import os
import json
import requests
import pandas as pd
from dotenv import load_dotenv
from flask import Flask, request, jsonify, render_template, session
from werkzeug.utils import secure_filename
from google import genai

# --- Configuration ---
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'xlsx', 'xls', 'csv'}
SECRET_KEY = 'your-very-secret-key'  # CHANGE THIS in production
OLLAMA_BASE_URL = 'http://localhost:11434'

# --- Load Environment Variables ---
load_dotenv()
api_key = os.getenv("GOOGLE_API_KEY", "")

# --- Flask App Setup ---
app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['SECRET_KEY'] = SECRET_KEY
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# --- Global Data Store (simplified — single user) ---
data_store = {
    "df": None,           # The loaded pandas DataFrame
    "filename": None,     # Name of the uploaded file
    "provider": "gemini", # Selected LLM provider
    "model": None,        # Selected model name
}


# --- Helper Functions ---
def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def load_excel(filepath):
    """Load an Excel or CSV file into a pandas DataFrame."""
    ext = filepath.rsplit('.', 1)[1].lower()
    if ext == 'csv':
        return pd.read_csv(filepath)
    else:
        return pd.read_excel(filepath, engine='openpyxl')


def build_data_context(df, max_rows=50):
    """Build a text summary of the DataFrame for the LLM context."""
    context_parts = []

    # Basic info
    context_parts.append(f"Dataset: {data_store['filename']}")
    context_parts.append(f"Shape: {df.shape[0]} rows × {df.shape[1]} columns")
    context_parts.append(f"Columns: {', '.join(df.columns.tolist())}")

    # Data types
    dtypes = df.dtypes.to_string()
    context_parts.append(f"\nColumn Data Types:\n{dtypes}")

    # Numeric summary
    numeric_cols = df.select_dtypes(include='number')
    if not numeric_cols.empty:
        stats = numeric_cols.describe().to_string()
        context_parts.append(f"\nNumeric Statistics:\n{stats}")

    # Null info
    null_counts = df.isnull().sum()
    if null_counts.any():
        context_parts.append(f"\nMissing Values:\n{null_counts[null_counts > 0].to_string()}")

    # Sample data (first N rows)
    sample_rows = min(max_rows, len(df))
    sample = df.head(sample_rows).to_string(index=False)
    context_parts.append(f"\nFirst {sample_rows} rows of data:\n{sample}")

    return "\n".join(context_parts)


def ask_gemini(prompt, model="gemini-2.0-flash"):
    """Send a prompt to Google Gemini API."""
    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model,
        contents=prompt,
    )
    return response.text


def ask_ollama(prompt, model="tinyllama"):
    """Send a prompt to local Ollama instance."""
    url = f"{OLLAMA_BASE_URL}/api/generate"
    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
    }
    print(f"Sending to Ollama ({model}), prompt length: {len(prompt)} chars...")
    response = requests.post(url, json=payload, timeout=300)
    response.raise_for_status()
    result = response.json().get("response", "No response from Ollama.")
    print(f"Ollama responded: {len(result)} chars")
    return result


def ask_llm(question, df, provider="gemini", model=None):
    """Route the question to the selected LLM provider with DataFrame context."""
    # Use smaller context for local models (they have limited context windows)
    max_rows = 15 if provider == "ollama" else 50
    context = build_data_context(df, max_rows=max_rows)

    prompt = f"""You are a data analyst assistant. Analyze the dataset below and answer the question.
Be concise and accurate. Use markdown formatting.

--- DATA ---
{context}
--- END DATA ---

Question: {question}

Answer:"""

    print(f"LLM call: provider={provider}, model={model}, prompt_len={len(prompt)}")

    if provider == "gemini":
        return ask_gemini(prompt, model or "gemini-2.0-flash")
    elif provider == "ollama":
        return ask_ollama(prompt, model or "tinyllama")
    else:
        raise ValueError(f"Unknown provider: {provider}")


# --- Flask Routes ---
@app.route('/')
def index():
    """Renders the main page."""
    session.pop('file_processed', None)
    session.pop('filename', None)
    return render_template('index.html')


@app.route('/models', methods=['GET'])
def get_ollama_models():
    """Fetches available models from the local Ollama instance."""
    try:
        resp = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        resp.raise_for_status()
        models = [m['name'] for m in resp.json().get('models', [])]
        return jsonify({"models": models})
    except Exception as e:
        print(f"Could not reach Ollama: {e}")
        return jsonify({"models": [], "error": "Ollama not reachable"}), 200


@app.route('/upload', methods=['POST'])
def upload_file():
    """Handles Excel/CSV file uploads and processes them."""
    global data_store

    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400

    file = request.files['file']
    provider = request.form.get('provider', 'gemini')
    model = request.form.get('model', '')

    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)

        # Cleanup old uploads
        try:
            for f in os.listdir(app.config['UPLOAD_FOLDER']):
                os.remove(os.path.join(app.config['UPLOAD_FOLDER'], f))
        except Exception as e:
            print(f"Error cleaning up: {e}")

        try:
            file.save(filepath)
            print(f"File saved: {filepath}")

            # Load into pandas
            df = load_excel(filepath)
            print(f"Loaded DataFrame: {df.shape[0]} rows × {df.shape[1]} columns")

            # Store globally
            data_store["df"] = df
            data_store["filename"] = filename
            data_store["provider"] = provider
            data_store["model"] = model if model else None

            # Session tracking
            session['file_processed'] = True
            session['filename'] = filename

            # Build preview (first 10 rows)
            preview = {
                "columns": df.columns.tolist(),
                "rows": json.loads(df.head(10).to_json(orient='records', date_format='iso')),
                "total_rows": len(df),
                "total_cols": len(df.columns),
            }

            return jsonify({
                "message": f"File '{filename}' uploaded successfully! {df.shape[0]} rows × {df.shape[1]} columns loaded.",
                "preview": preview,
            })

        except Exception as e:
            if os.path.exists(filepath):
                os.remove(filepath)
            session.pop('file_processed', None)
            session.pop('filename', None)
            print(f"Error during upload/processing: {e}")
            return jsonify({"error": f"An error occurred: {e}"}), 500
    else:
        return jsonify({"error": "File type not allowed (only .xlsx, .xls, .csv)"}), 400


@app.route('/preview', methods=['GET'])
def preview_data():
    """Returns the first N rows of the loaded data."""
    df = data_store.get("df")
    if df is None:
        return jsonify({"error": "No data loaded. Please upload a file first."}), 400

    n = request.args.get('n', 10, type=int)
    preview = {
        "columns": df.columns.tolist(),
        "rows": json.loads(df.head(n).to_json(orient='records', date_format='iso')),
        "total_rows": len(df),
        "total_cols": len(df.columns),
    }
    return jsonify(preview)


@app.route('/ask', methods=['POST'])
def ask_question():
    """Handles incoming questions and returns answers from the selected LLM."""
    if not session.get('file_processed'):
        return jsonify({"error": "Please upload an Excel file first."}), 400

    data = request.get_json()
    question = data.get('question')
    provider = data.get('provider', data_store.get('provider', 'gemini'))
    model = data.get('model', data_store.get('model'))

    if not question:
        return jsonify({"error": "No question provided"}), 400

    df = data_store.get("df")
    if df is None:
        session.pop('file_processed', None)
        session.pop('filename', None)
        return jsonify({"error": "Data not loaded. Please re-upload the file."}), 500

    try:
        print(f"Question: {question} | Provider: {provider} | Model: {model}")
        answer = ask_llm(question, df, provider=provider, model=model)
        print(f"Answer: {answer[:200]}...")
        return jsonify({"answer": answer})

    except Exception as e:
        print(f"Error answering question: {e}")
        return jsonify({"error": f"An error occurred: {e}"}), 500


# --- Run the App ---
if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
