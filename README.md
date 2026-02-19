
<p align="center">
  <img src="./templates/logo.svg"/>
</p>

<h1 align="center">Talk2Excel - Chat with your Spreadsheets</h1>

Talk2Excel is an intelligent web application that allows you to have interactive conversations with your Excel and CSV files. Upload a spreadsheet, and the app lets you ask questions about your data in plain English — powered by **Google Gemini** or a **local Ollama** model.

> [!WARNING]
> ## ⚠️ Disclaimer: For Demonstration Purposes Only
> This application is intended for demonstration and personal use. It is **not suitable for a production environment or multi-user setup** due to the following simplifications:
> - **Global State:** The application uses a single global data store. Multiple simultaneous users will overwrite each other's sessions.
> - **File Handling:** The server cleans up all previously uploaded files upon a new upload.
> - **Security:** The default Flask `SECRET_KEY` is hardcoded and must be changed for any real deployment.

---

## ✨ Features

- **Natural Language Q&A** — Ask questions about your spreadsheet data in plain English and get AI-generated answers.
- **Dual LLM Provider Support** — Choose between **Google Gemini** (cloud) or **Ollama** (local/offline) as your AI backend.
- **Excel & CSV Support** — Upload `.xlsx`, `.xls`, or `.csv` files.
- **Data Preview** — View a preview table of your uploaded data directly in the browser.
- **Markdown Responses** — Answers are formatted in clean Markdown with support for tables, lists, and more.
- **Chat History** — View and continue your conversation within the session.
- **Easy Setup** — Get running with just a few commands.

---

## 📁 Project Structure

```
Talk2Excel/
├── app.py                  # Flask backend — routes, LLM integration, data processing
├── requirements.txt        # Python dependencies
├── .env                    # Environment variables (API keys) — not committed to git
├── .gitignore
├── README.md
├── templates/
│   ├── index.html          # Main HTML page (Jinja2 template)
│   └── logo.svg            # Application logo
├── static/
│   ├── css/
│   │   └── style.css       # Application styles
│   └── js/
│       └── script.js       # Frontend logic (upload, chat, preview)
└── uploads/                # Temporary storage for uploaded files (auto-created)
```

---

## 🚀 Getting Started

Follow these steps to set up and run Talk2Excel on your local machine.

### Prerequisites

| Requirement | Details |
|---|---|
| **Python** | Version 3.8 or higher |
| **pip** | Python package installer (comes with Python) |
| **Google Gemini API Key** | Required if using Gemini as the LLM provider |
| **Ollama** *(optional)* | Required only if you want to use local models instead of Gemini |

### Step 1 — Clone the Repository

```bash
git clone https://github.com/nishanthnaa52/Talk2Excel.git
cd Talk2Excel
```

### Step 2 — Create a Virtual Environment *(recommended)*

Creating a virtual environment keeps your project dependencies isolated.

**On Windows:**
```bash
python -m venv venv
venv\Scripts\activate
```

**On macOS / Linux:**
```bash
python3 -m venv venv
source venv/bin/activate
```

### Step 3 — Install Dependencies

```bash
pip install -r requirements.txt
```

This will install the following packages:

| Package | Purpose |
|---|---|
| `Flask` | Web framework for the backend |
| `werkzeug` | WSGI utilities (used by Flask) |
| `python-dotenv` | Loads environment variables from `.env` |
| `google-genai` | Google Gemini API client |
| `pandas` | Data manipulation and analysis |
| `openpyxl` | Excel file (.xlsx) reader |
| `requests` | HTTP client (used for Ollama API calls) |
| `numpy` | Numerical computing (pandas dependency) |

### Step 4 — Configure API Keys

Create a `.env` file in the project root directory:

```bash
# .env
GOOGLE_API_KEY="your_google_gemini_api_key_here"
```

**How to get your API key:**
- **Google Gemini:** Visit [Google AI Studio](https://aistudio.google.com/app/apikey) to generate a free API key.

> [!IMPORTANT]
> - The `.env` file is listed in `.gitignore` and will **not** be committed to version control.
> - For production use, change the `SECRET_KEY` value in `app.py` from its default.

### Step 5 — Run the Application

```bash
python app.py
```

You should see output similar to:

```
 * Serving Flask app 'app'
 * Debug mode: on
 * Running on all addresses (0.0.0.0)
 * Running on http://127.0.0.1:5000
 * Running on http://<your-ip>:5000
```

### Step 6 — Open in Browser

Navigate to:

```
http://127.0.0.1:5000
```

---

## 📖 Usage

1. **Select your LLM Provider:**
   - **Gemini** — Uses Google's cloud-based Gemini 2.0 Flash model (requires API key).
   - **Ollama** — Uses a locally running Ollama instance (requires [Ollama](https://ollama.com/) installed and running).

2. **Upload a Spreadsheet:**
   - Click the upload area or drag & drop an `.xlsx`, `.xls`, or `.csv` file.
   - The app will load and display a preview of your data.

3. **Ask Questions:**
   - Type your question in the chat input (e.g., *"What is the average sales amount?"* or *"Which region has the most entries?"*).
   - The AI will analyze your data and respond with a formatted answer.

4. **View Data Preview:**
   - After uploading, you can view the first rows of your dataset in a table format.

---

## 🔧 Using Ollama (Optional — Local LLM)

If you prefer to run models locally without sending data to the cloud:

1. **Install Ollama:** Download from [ollama.com](https://ollama.com/) and follow the installation instructions.

2. **Pull a model:**
   ```bash
   ollama pull tinyllama
   ```

3. **Start Ollama:** Ensure the Ollama server is running (it runs on `http://localhost:11434` by default).

4. **Select "Ollama"** as the provider in the Talk2Excel UI and choose your model.

> [!NOTE]
> Local models have smaller context windows. The app automatically reduces the data context sent to Ollama (15 rows vs. 50 rows for Gemini) to stay within limits.

---

## 🛠️ Technologies Used

| Category | Technology |
|---|---|
| **Backend** | Flask (Python) |
| **LLM Providers** | Google Gemini (`google-genai`), Ollama (local) |
| **Data Processing** | pandas, openpyxl, numpy |
| **Frontend** | HTML, CSS, JavaScript |
| **HTTP Client** | requests (for Ollama API) |
| **Environment Management** | python-dotenv |

---

## 🐛 Troubleshooting

| Problem | Solution |
|---|---|
| `ModuleNotFoundError` | Make sure you've activated your virtual environment and run `pip install -r requirements.txt` |
| `GOOGLE_API_KEY not set` | Create a `.env` file with your API key (see Step 4 above) |
| Ollama models not showing | Ensure Ollama is running (`ollama serve`) and you've pulled at least one model |
| Port 5000 already in use | Stop the other process using port 5000, or change the port in `app.py` |
| Excel file won't upload | Only `.xlsx`, `.xls`, and `.csv` files are supported |

---

## 📄 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Serves the main web interface |
| `POST` | `/upload` | Upload an Excel/CSV file and select LLM provider |
| `GET` | `/preview?n=10` | Get the first *n* rows of the loaded data |
| `POST` | `/ask` | Send a question and receive an AI-generated answer |
| `GET` | `/models` | Fetch available Ollama models |

---

