import uuid
from typing import Optional, List
import sqlalchemy
from sqlmodel import Column, Field, SQLModel, Relationship, JSON, Float
from sqlalchemy.dialects.postgresql import ARRAY

# --- User Model ---
class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    is_active: bool = Field(default=True)
    
    files: List["File"] = Relationship(back_populates="owner")
    folders: List["Folder"] = Relationship(back_populates="owner")

# --- Folder Model ---
class Folder(SQLModel, table=True):
    id: str = Field(default_factory=lambda: f"folder_{uuid.uuid4()}", primary_key=True)
    name: str
    
    owner_id: int = Field(foreign_key="user.id")
    owner: User = Relationship(back_populates="folders")
    
    parent_id: Optional[str] = Field(default=None, foreign_key="folder.id")
    parent: Optional["Folder"] = Relationship(
        back_populates="subfolders",
        sa_relationship_kwargs={'remote_side': 'Folder.id'}
    )
    subfolders: List["Folder"] = Relationship(back_populates="parent")
    
    files: List["File"] = Relationship(back_populates="folder")

# --- File Model ---

class File(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    stored_filename: str = Field(unique=True, index=True)
    encrypted_metadata: str
    metadata_iv: str
    file_iv: str

    owner_id: int = Field(foreign_key="user.id")
    owner: "User" = Relationship(back_populates="files")

    folder_id: Optional[str] = Field(default=None, foreign_key="folder.id")  # ← make it optional
    folder: Optional["Folder"] = Relationship(back_populates="files")

class VectorChunk(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    file_id: int = Field(foreign_key="file.id")
    folder_id: str = Field(foreign_key="folder.id")
    owner_id: int = Field(foreign_key="user.id")
    embedding: List[float] = Field(sa_column=Column(ARRAY(Float)))
    preview: str
    chunk_index: int