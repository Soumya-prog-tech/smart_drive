import React, { useState } from 'react'
import { encryptFile, encryptMetadata } from '../services/crypto'
import { api } from '../services/api'

// Helper function to convert a Blob to a Base64 string
const blobToBase64 = blob => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(blob)
    reader.onloadend = () => {
      // The result includes the Base64 prefix "data:...", we need to remove it.
      resolve(reader.result.split(',')[1])
    }
    reader.onerror = error => {
      reject(error)
    }
  })
}

const UploadModal = ({ isOpen, onClose, onUploadSuccess, encryptionKey, currentFolderId }) => {
  const [file, setFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState('')

  const handleFileChange = e => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setError('') // Clear previous errors
    }
  }

  const handleDragEnter = e => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = e => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDragOver = e => {
    e.preventDefault()
    e.stopPropagation() // Necessary to allow drop
  }

  const handleDrop = e => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setFile(e.dataTransfer.files[0])
      setError('') // Clear previous errors
      e.dataTransfer.clearData()
    }
  }

  const handleSubmit = async e => {
    e.preventDefault()
    if (!file) {
      setError('Please select a file.')
      return
    }
    setIsUploading(true)
    setError('')

    try {
      // 1. Encrypt metadata
      const { encryptedMetadata, iv: metadataIv } = await encryptMetadata(
        {
          original_filename: file.name,
          content_type: file.type || 'application/octet-stream'
        },
        encryptionKey
      )

      // 2. Encrypt file
      const {encryptedFileBlob, iv: fileIv } = await encryptFile(
        file,
        encryptionKey
      )


      // 4. Prepare and send form data
      const formData = new FormData()
      formData.append('encrypted_file', encryptedFileBlob, 'encrypted.bin')
      formData.append('encrypted_metadata', encryptedMetadata)
      formData.append('metadata_iv', JSON.stringify(metadataIv))
      formData.append('file_iv', JSON.stringify(fileIv))
      formData.append('folder_id', currentFolderId)
      await api.post('/files/upload', formData)

      onUploadSuccess() // Notify parent component of success
      handleClose() // Close and reset modal
    } catch (err) {
      console.error('Upload failed:', err)
      setError('Upload failed. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleClose = () => {
    setFile(null)
    setError('')
    setIsUploading(false)
    setIsDragging(false)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className='fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4'>
      <div className='bg-white rounded-lg shadow-xl p-6 sm:p-8 w-full max-w-md'>
        <div className='flex justify-between items-center mb-4'>
          <h2 className='text-xl font-semibold text-gray-800'>
            Upload New File
          </h2>
          <button
            onClick={handleClose}
            className='text-gray-400 hover:text-gray-600'
          >
            <svg
              className='h-6 w-6'
              fill='none'
              viewBox='0 0 24 24'
              stroke='currentColor'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth='2'
                d='M6 18L18 6M6 6l12 12'
              />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          {/* This label now wraps the entire dropzone, making it all clickable */}
          <label
            htmlFor='file-upload'
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            className={`mt-2 flex justify-center rounded-lg border-2 border-dashed px-6 pt-5 pb-6 cursor-pointer transition-colors duration-200 ease-in-out ${
              isDragging
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <div className='space-y-1 text-center'>
              <svg
                className='mx-auto h-12 w-12 text-gray-400'
                stroke='currentColor'
                fill='none'
                viewBox='0 0 48 48'
                aria-hidden='true'
              >
                <path
                  d='M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </svg>
              <div className='flex text-sm text-gray-600 justify-center'>
                <span className='font-medium text-blue-600 hover:text-blue-500'>
                  Click to upload
                </span>
                <p className='pl-1'>or drag and drop</p>
              </div>
              <p className='text-xs text-gray-500 pt-1'>
                {file ? file.name : 'Any file up to 50MB'}
              </p>
            </div>
            {/* The actual file input is hidden but linked via the label's htmlFor */}
            <input
              id='file-upload'
              name='file-upload'
              type='file'
              className='sr-only'
              onChange={handleFileChange}
            />
          </label>

          {error && <p className='mt-2 text-sm text-red-600'>{error}</p>}

          <div className='mt-6 flex justify-end space-x-3'>
            <button
              type='button'
              onClick={handleClose}
              className='px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500'
            >
              Cancel
            </button>
            <button
              type='submit'
              disabled={isUploading || !file}
              className='px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
            >
              {isUploading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default UploadModal
