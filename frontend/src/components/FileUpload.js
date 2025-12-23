import React from 'react';
import './FileUpload.css';

export default function FileUpload({ files, setFiles, onUpload, loading }) {
  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files));
  };

  return (
    <div className="file-upload-container">
      <div className="upload-section">
        <label htmlFor="pdf-input" className="file-label">
          Select PDF Files:
        </label>
        <input
          id="pdf-input"
          type="file"
          accept="application/pdf"
          multiple
          onChange={handleFileChange}
          className="file-input"
        />
        {files.length > 0 && (
          <div className="file-list">
            <p className="file-count">Selected: {files.length} file(s)</p>
            <ul>
              {files.map((file, idx) => (
                <li key={idx}>{file.name}</li>
              ))}
            </ul>
          </div>
        )}
        <button
          onClick={onUpload}
          disabled={loading || files.length === 0}
          className="upload-button"
        >
          {loading ? 'Analyzing...' : 'Analyze PDFs'}
        </button>
      </div>
    </div>
  );
}
