    # PDF Question Mapper - MERN Application

    A full-stack MERN (MongoDB, Express, React, Node.js) web application that analyzes exam PDFs and extracts:
    - Printed page numbers (supports both arabic and roman numerals)
    - Question identifiers and their ranges per page
    - Detailed page summaries

    ## Installation & Setup


    ### Backend Setup

    ```bash
    cd D:\MERN\backend
    npm install
    ```

    Update `.env` file if needed:
    ```

    FRONTEND_URL=http://localhost:3000
    NODE_ENV=development
    ```

    Start backend:
    ```bash
    npm start
    ```

    Backend will run at `http://localhost:4000`

    ### Frontend Setup

    ```bash
    cd D:\MERN\frontend
    npm install
    ```

    Update `.env` file if needed:
    ```
    REACT_APP_API_URL=http://localhost:4000
    ```

    Start frontend:
    ```bash
    npm start
    ```

    Frontend will run at `http://localhost:3000`

    ## API Endpoints

    ### Analyze PDF
    **POST** `/api/pdf/analyze`

    **Request:**
    - Multipart form data with field name `files` (one or multiple PDF files)

    **Response:**
    ```json
    {
    "results": [
        {
        "fileName": "exam.pdf",
        "totalPages": 10,
        "printedPageSequence": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        "pageSummary": [
            {
            "printedPage": 1,
            "range": null,
            "questionStarts": []
            },
            {
            "printedPage": 2,
            "range": "1-5",
            "questionStarts": [1, 2, 3, 4, 5]
            }
        ]
        }
    ]
    }
    ```
