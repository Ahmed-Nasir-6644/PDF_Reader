import React, { useState } from 'react';
import FileUpload from './components/FileUpload';
import ResultsSummary from './components/ResultsSummary';
import { uploadPDFs } from './services/api';
import './App.css';

function App() {
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleUpload = async () => {
    if (!files.length) {
      setError('Please select at least one PDF file');
      return;
    }

    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const data = await uploadPDFs(files);
      setResults(data.results);
      setFiles([]);
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <div className="app-header">
        <h1>PDF Question Mapper</h1>
        <p className="subtitle">Analyze exam PDFs and extract question mappings</p>
      </div>

      <div className="app-content">
        <FileUpload
          files={files}
          setFiles={setFiles}
          onUpload={handleUpload}
          loading={loading}
        />

        {error && <div className="error-alert">{error}</div>}

        {results && <ResultsSummary results={results} />}
      </div>

      <footer className="app-footer">
        <p>&copy; 2025 PDF Question Mapper | MERN Application</p>
      </footer>
    </div>
  );
}

export default App;
