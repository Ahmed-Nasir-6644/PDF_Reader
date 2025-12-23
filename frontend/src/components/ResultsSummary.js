import React from 'react';
import './ResultsSummary.css';

export default function ResultsSummary({ results }) {
  return (
    <div className="results-container">
      <h2>Analysis Results</h2>
      {results.map((result, idx) => (
        <div key={idx} className="result-card">
          <h3 className="file-name">{result.fileName}</h3>
          {result.error ? (
            <div className="error-message">Error: {result.error}</div>
          ) : (
            <div className="result-content">
              <div className="summary-info">
                <p>
                  <strong>Total Pages:</strong> {result.totalPages}
                </p>
                <p>
                  <strong>Printed Pages:</strong> {result.printedPageSequence.join(', ')}
                </p>
              </div>
              <div className="page-details">
                <h4>Page Details</h4>
                {result.pageSummary.length > 0 ? (
                  <ul>
                    {result.pageSummary.map((page, pIdx) => (
                      <li key={pIdx}>
                        <span className="page-num">Page {page.printedPage}:</span>
                        <span className="page-info">
                          {page.range === null
                            ? 'No question at all'
                            : `Question ${page.range}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="no-pages">No pages with printed numbers found.</p>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
