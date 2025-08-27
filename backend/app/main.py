# main.py
# --- Main application file with E2EE file handling + AI integrations ---

import os
import numpy as np
from contextlib import asynccontextmanager
from typing import List

from fastapi import FastAPI, Depends, HTTPException, status, Request, Response, UploadFile, File, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from dotenv import load_dotenv
import openai

from app.config import settings

from app import crud, models, schemas, security, azure_handler
from app.database import engine, get_db

# =====================================================
# 🔹 Load Environment Variables
# =====================================================
load_dotenv()
openai.api_key = settings.OPENAI_API_KEY

# =====================================================
# 🔹 Rate Limiting Setup
# =====================================================
limiter = Limiter(key_func=get_remote_address)

# =====================================================
# 🔹 Lifespan Management
# =====================================================
@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Starting up...")
    await azure_handler.initialize_container()
    models.SQLModel.metadata.create_all(engine)
    yield
    print("Shutting down...")

# =====================================================
# 🔹 FastAPI App Config
# =====================================================
app = FastAPI(
    title="Production-Grade Authentication & E2EE Storage API",
    description="API with secure user authentication, end-to-end encrypted file storage (Azure), and AI features.",
    version="5.0.0",
    lifespan=lifespan
)

# =====================================================
# 🔹 CORS Middleware
# =====================================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # ⚠️ adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =====================================================
# 🔹 Rate Limiter
# =====================================================
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# =====================================================
# 🔹 Authentication Routes
# =====================================================
@app.post("/api/v1/register", response_model=schemas.UserPublic, status_code=status.HTTP_201_CREATED, tags=["Authentication"])
@limiter.limit("5/minute")
def register_user(request: Request, user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    return crud.create_user(db=db, user=user)

@app.post("/api/v1/login", response_model=schemas.Token, tags=["Authentication"])
@limiter.limit("10/minute")
def login_for_access_token(
    response: Response, request: Request, form_data: schemas.UserLogin, db: Session = Depends(get_db)
):
    user = security.authenticate_user(db, email=form_data.email, password=form_data.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    
    access_token = security.create_access_token(data={"sub": user.email})
    refresh_token = security.create_refresh_token(data={"sub": user.email})

    response.set_cookie(
        key="refresh_token", value=refresh_token, httponly=True, samesite="strict", secure=True,
        max_age=security.settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/api/v1/token/refresh", response_model=schemas.Token, tags=["Authentication"])
def refresh_access_token(request: Request, db: Session = Depends(get_db)):
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token not found")
    new_access_token = security.refresh_token(token=refresh_token, db=db)
    return {"access_token": new_access_token, "token_type": "bearer"}

@app.get("/api/v1/users/me", response_model=schemas.UserPublic, tags=["Users"])
def read_users_me(current_user: models.User = Depends(security.get_current_active_user)):
    return current_user

# =====================================================
# 🔹 E2EE File Management (Azure)
# =====================================================
@app.post("/api/v1/files/upload", response_model=schemas.FilePublic, tags=["Files"])
async def upload_encrypted_file(
    encrypted_file: UploadFile = File(...),
    encrypted_metadata: str = Form(...),
    metadata_iv: str = Form(...),
    file_iv: str = Form(...),
    folder_id : str = Form("root"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    try:
        stored_filename = await azure_handler.upload_file_to_azure(encrypted_file)
        file_create_schema = schemas.FileCreate(
            stored_filename=stored_filename,
            encrypted_metadata=encrypted_metadata,
            metadata_iv=metadata_iv,
            file_iv=file_iv,
            folder_id=folder_id
        )
        return crud.create_file_record(db=db, file=file_create_schema, user_id=current_user.id)
    except Exception as e:
        print(f"ERROR during file upload: {e}")
        raise HTTPException(status_code=500, detail=f"File upload failed: {str(e)}")

@app.get("/api/v1/files", response_model=List[schemas.FilePublic], tags=["Files"])
def list_user_files(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    return crud.get_files_by_user(db=db, user_id=current_user.id)

@app.get("/api/v1/files/download/{file_id}", response_model=schemas.FileDownloadInfo, tags=["Files"])
async def get_file_download_url(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    db_file = crud.get_file_by_id(db=db, file_id=file_id, user_id=current_user.id)
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
    
    download_url = await azure_handler.get_file_download_url(db_file.stored_filename)
    return schemas.FileDownloadInfo(
        download_url=download_url,
        encrypted_metadata=db_file.encrypted_metadata,
        file_iv=db_file.file_iv,
        metadata_iv=db_file.metadata_iv
    )

@app.post("/api/v1/folders", response_model=schemas.FolderPublic, tags=["Folders"])
async def create_new_folder(
    folder: schemas.FolderCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    return crud.create_folder(db=db, folder=folder, user_id=current_user.id)

@app.get("/api/v1/items", tags=["Items"])
async def get_folder_items(
    folder_id: str = Query("root"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    items = crud.get_items_by_folder(db=db, user_id=current_user.id, folder_id=folder_id)
    response = []
    for item in items:
        if isinstance(item, models.Folder):
            response.append({
                "id": item.id,
                "name": item.name,
                "type": "folder",
                "parent_id": item.parent_id or "root"
            })
        elif isinstance(item, models.File):
            response.append({
                "id": item.id,
                "type": "file",
                "encrypted_metadata": item.encrypted_metadata,
                "metadata_iv": item.metadata_iv,
                "file_iv": item.file_iv,
                "folder_id": item.folder_id or "root"
            })
    return response 

# =====================================================
# 🔹 AI Features (Embeddings + Chat)
# =====================================================
@app.post("/api/v1/vectors/embed", tags=["AI"])
async def embed_text(request: dict, current_user: models.User = Depends(security.get_current_active_user)):
    text = request.get("text")
    if not text:
        raise HTTPException(400, "Missing text to embed")
    try:
        resp = openai.embeddings.create(model="text-embedding-3-small", input=text)
        return {"embedding": resp.data[0].embedding}
    except Exception as e:
        raise HTTPException(500, f"Embedding failed: {str(e)}")

@app.post("/api/v1/vectors/upsert", tags=["AI"])
async def upsert_vector(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    emb = payload.get("embedding")
    metadata = payload.get("metadata", {})
    if not emb:
        raise HTTPException(400, "Missing embedding")
    return crud.upsert_vector(db=db, user_id=current_user.id, embedding=emb, metadata=metadata)

@app.post("/api/v1/chat", tags=["AI"])
async def chat_with_ai(
    query: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(security.get_current_active_user)
):
    qtext = query.get("query")
    folder_id = query.get("folder_id", "root")
    if not qtext:
        raise HTTPException(400, "Query is required")

    # Step 1: embed query
    q_emb = openai.embeddings.create(
        model="text-embedding-3-small",
        input=qtext
    ).data[0].embedding

    # Step 2: retrieve user vectors
    vectors = crud.get_vectors_by_user_and_folder(db, user_id=current_user.id, folder_id=folder_id)
    if not vectors:
        return {"answer": "No context found for this folder."}

    # Step 3: cosine similarity
    sims = []
    for v in vectors:
        emb = np.array(v.embedding)
        score = np.dot(q_emb, emb) / (np.linalg.norm(q_emb) * np.linalg.norm(emb))
        sims.append((score, v))
    sims.sort(key=lambda x: x[0], reverse=True)
    top_k = [s[1] for s in sims[:5]]

    # Build context from stored chunks
    context = "\n\n".join([f"Source: {t.text[:100]} ..." for t in top_k])

    # Step 4: GPT answer
    prompt = f"""
    You are an assistant. Use the following extracted context to answer the question.
    Always cite source preview text when answering.

    Context:
    {context}

    Question: {qtext}
    """

    try:
        completion = openai.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
        )
        answer = completion.choices[0].message.content
        return {"answer": answer}
    except Exception as e:
        raise HTTPException(500, f"Chat failed: {str(e)}")
