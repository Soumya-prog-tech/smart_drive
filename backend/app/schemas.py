from pydantic import BaseModel, EmailStr
from typing import List, Optional
from sqlmodel import SQLModel

# --- User Schemas ---
class UserBase(SQLModel):
    email: EmailStr

class UserCreate(UserBase):
    password: str

class UserLogin(UserBase):
    password: str

class UserPublic(UserBase):
    id: int
    is_active: bool

# --- Token Schemas ---
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

# --- Folder Schemas ---
class FolderBase(SQLModel):
    name: str
    parent_id: Optional[str] = "root"

class FolderCreate(FolderBase):
    pass

class FolderPublic(FolderBase):
    id: str
    owner_id: int
    type: str = "folder" # Add type for frontend differentiation

# --- File Schemas ---
class FileBase(SQLModel):
    encrypted_metadata: str
    metadata_iv: str
    file_iv: str
    folder_id: Optional[str] = "root"  # ← allow None

class FilePublic(FileBase):
    id: int
    owner_id: int
    type: str = "file"
    folder_id: Optional[str] = "root"  # ← also optional for response

class FileCreate(FileBase):
    stored_filename: str


class FileDownloadInfo(BaseModel):
    download_url: str
    encrypted_metadata: str
    metadata_iv: str
    file_iv: str

class VectorChunkCreate(BaseModel):
    embedding: List[float]
    metadata: dict  # file_id, folder_id, owner_id, chunk_index, preview

class VectorChunkPublic(BaseModel):
    id: int
    text: str
    chunk_index: int
    file_id: int
    folder_id: str