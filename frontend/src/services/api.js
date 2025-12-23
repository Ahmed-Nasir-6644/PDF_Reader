const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:4000';

export const uploadPDFs = async (files) => {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));

  try {
    const response = await fetch(`${API_BASE_URL}/api/pdf/analyze`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error uploading PDFs:', error);
    throw error;
  }
};
