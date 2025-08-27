// ============================
// Key derivation
// ============================
export async function deriveKeyFromPassword(password, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return window.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 600000, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

function arrayBufferToBase64(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000; // 32KB chunks to avoid call stack overflow
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

// ============================
// Metadata encryption
// ============================
export async function encryptMetadata(metadata, key) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const encodedMetadata = enc.encode(JSON.stringify(metadata));

  const encryptedData = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encodedMetadata
  );

  return {
    encryptedMetadata: arrayBufferToBase64(encryptedData), // safe Base64
    iv: Array.from(iv), // send as array of numbers
  };
}

// ============================
// File encryption
// ============================
export async function encryptFile(file, key) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const fileBuffer = await file.arrayBuffer();

  const encryptedFile = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    fileBuffer
  );

  // return encrypted file as Blob, not Base64
  return {
    encryptedFileBlob: new Blob([encryptedFile]),
    iv: Array.from(iv),
  };
}


// ============================
// Metadata decryption
// ============================
export async function decryptMetadata(encryptedMetadataBase64, key, iv) {
  try {
    const encryptedData = base64ToArrayBuffer(encryptedMetadataBase64);

    const decryptedData = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(iv) },
      key,
      encryptedData
    );

    const dec = new TextDecoder();
    return JSON.parse(dec.decode(decryptedData));
  } catch (err) {
    console.error("decryptMetadata failed:", err);
    throw err;
  }
}

// ============================
// File Decryption
export async function decryptFile(encryptedBuffer, key, ivArray) {
  try {
    const iv = new Uint8Array(ivArray);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      encryptedBuffer
    );

    return new Blob([decryptedBuffer]); // return decrypted Blob
  } catch (err) {
    console.error("Decryption failed:", err);
    throw err;
  }
}


