// Configure marked.js
marked.setOptions({ breaks: true, gfm: true });

const uploadButton = document.getElementById('uploadButton');
const excelFile = document.getElementById('excelFile');
const statusText = document.getElementById('statusText');
const loader = document.getElementById('loader');
const uploadedFileNameDiv = document.getElementById('uploadedFileName');
const uploadContainer = document.getElementById('uploadContainer');
const chatSection = document.getElementById('chatSection');
const chatArea = document.getElementById('chatArea');
const questionInput = document.getElementById('questionInput');
const sendButton = document.getElementById('sendButton');
const historyButton = document.getElementById('historyButton');
const historyPanel = document.getElementById('historyPanel');
const skipViewBtn = document.getElementById('skip-view');
const backToBtn = document.getElementById('backToBtn');
const providerSelect = document.getElementById('providerSelect');
const modelSelectContainer = document.getElementById('modelSelectContainer');
const modelSelect = document.getElementById('modelSelect');
const togglePreviewButton = document.getElementById('togglePreviewButton');
const dataPreviewContainer = document.getElementById('dataPreviewContainer');
const dataPreviewTable = document.getElementById('dataPreviewTable');
const dataInfo = document.getElementById('dataInfo');

console.log("Talk2Excel JS loaded.");

// --- Provider / Model Selection ---
providerSelect.addEventListener('change', () => {
  if (providerSelect.value === 'ollama') {
    modelSelectContainer.classList.remove('hidden');
    fetchOllamaModels();
  } else {
    modelSelectContainer.classList.add('hidden');
  }
});

async function fetchOllamaModels() {
  try {
    const resp = await fetch('/models');
    const data = await resp.json();
    modelSelect.innerHTML = '';
    if (data.models && data.models.length > 0) {
      data.models.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        modelSelect.appendChild(opt);
      });
    } else {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No models found (is Ollama running?)';
      modelSelect.appendChild(opt);
    }
  } catch (e) {
    modelSelect.innerHTML = '<option value="">Ollama unreachable</option>';
  }
}

// --- UI Helpers ---
function disableChat(message = "Processing...") {
  questionInput.disabled = true;
  sendButton.disabled = true;
  statusText.textContent = message;
  loader.classList.remove('hidden');
}

function enableChat(message = "Ready for next question.") {
  questionInput.disabled = false;
  sendButton.disabled = false;
  statusText.textContent = message;
  loader.classList.add('hidden');
  questionInput.focus();
}

function updateStatus(message, isError = false) {
  statusText.textContent = message;
  statusText.className = isError ? 'text-error text-sm' : 'text-base-content/70 text-sm';
}

function displayMessage(text, sender, isLoading = false) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender === 'user' ? 'message-user' : 'message-ai'}`;

  if (isLoading && sender === 'ai') {
    messageDiv.innerHTML = '<b class="loading-dots">...</b>';
    messageDiv.id = 'loadingMessage';
  } else {
    if (sender === 'ai') {
      messageDiv.innerHTML = marked.parse(text);
    } else {
      messageDiv.textContent = text;
    }
  }

  chatArea.appendChild(messageDiv);
  chatArea.scrollTop = chatArea.scrollHeight;

  if (!isLoading) {
    saveChatHistory(text, sender);
  }
}

// --- Chat History ---
function saveChatHistory(text, sender) {
  const history = JSON.parse(localStorage.getItem('chatHistory') || '[]');
  history.push({ text, sender });
  localStorage.setItem('chatHistory', JSON.stringify(history));
}

function toggleChatHistory() {
  if (historyPanel.classList.contains('hidden')) {
    const history = JSON.parse(localStorage.getItem('chatHistory') || '[]');
    historyPanel.innerHTML = '';
    if (history.length === 0) {
      const noHistory = document.createElement('p');
      noHistory.className = 'text-base-content/50';
      noHistory.textContent = 'No previous chats found.';
      historyPanel.appendChild(noHistory);
    } else {
      history.forEach(entry => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        const senderBold = document.createElement('b');
        senderBold.className = entry.sender === 'user' ? 'history-user' : 'history-ai';
        senderBold.textContent = entry.sender === 'user' ? 'You:' : 'AI:';
        historyItem.appendChild(senderBold);
        const historyContent = document.createElement("div");
        if (entry.sender === 'ai') {
          historyContent.innerHTML = marked.parse(entry.text);
        } else {
          historyContent.textContent = entry.text;
        }
        historyItem.appendChild(historyContent);
        historyPanel.appendChild(historyItem);
      });
    }
    historyPanel.classList.remove('hidden');
    historyButton.textContent = "Hide History";
  } else {
    historyPanel.classList.add('hidden');
    historyButton.textContent = "Show History";
  }
}

// --- Data Preview ---
function toggleDataPreview() {
  const isHidden = dataPreviewContainer.classList.toggle('hidden');
  togglePreviewButton.textContent = isHidden ? 'Show Data' : 'Hide Data';
}

function renderDataPreview(preview) {
  if (!preview || !preview.columns || !preview.rows) return;

  dataInfo.textContent = `${preview.total_rows} rows × ${preview.total_cols} columns (showing first ${preview.rows.length})`;

  let html = '<table class="data-preview-table"><thead><tr>';
  preview.columns.forEach(col => {
    html += `<th>${col}</th>`;
  });
  html += '</tr></thead><tbody>';

  preview.rows.forEach(row => {
    html += '<tr>';
    preview.columns.forEach(col => {
      const val = row[col] !== null && row[col] !== undefined ? row[col] : '';
      html += `<td>${val}</td>`;
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  dataPreviewTable.innerHTML = html;
}

// --- Upload ---
async function uploadFile() {
  if (!excelFile.files.length) {
    Swal.fire('Error', 'Please select an Excel or CSV file first.', 'error');
    return;
  }

  const file = excelFile.files[0];
  const provider = providerSelect.value;
  const model = provider === 'ollama' ? modelSelect.value : '';

  const formData = new FormData();
  formData.append('file', file);
  formData.append('provider', provider);
  formData.append('model', model);

  uploadedFileNameDiv.textContent = "";
  disableChat("Uploading file...");
  updateStatus("Uploading file...", false);
  uploadButton.disabled = true;

  try {
    updateStatus("Processing: Uploading file...", false);
    const response = await fetch('/upload', { method: 'POST', body: formData });
    updateStatus("Processing: Analyzing data...", false);
    const result = await response.json();

    if (response.ok) {
      uploadContainer.classList.add('hidden');
      chatSection.classList.remove('hidden');
      chatArea.innerHTML = "";

      localStorage.setItem('fileName', file.name);

      // Render data preview
      if (result.preview) {
        renderDataPreview(result.preview);
        togglePreviewButton.classList.remove('hidden');
      }

      const providerLabel = provider === 'gemini' ? '☁️ Gemini' : `🖥️ Ollama (${model})`;
      displayMessage(`📊 **${file.name}** loaded! ${result.preview.total_rows} rows × ${result.preview.total_cols} columns.\nUsing ${providerLabel}. Ask me anything about your data!`, 'ai');
      enableChat(`Ready to analyze ${file.name}!`);
      updateStatus(`Ready to analyze ${file.name}!`, false);

    } else {
      Swal.fire('Upload Failed', result.error || 'Error uploading file.', 'error');
      updateStatus("Upload failed.", true);
      enableChat("Upload failed. Try again.");
    }
  } catch (error) {
    console.error("Upload error:", error);
    Swal.fire('Network Error', 'Could not connect to server.', 'error');
    updateStatus("Upload failed (network error).", true);
    enableChat("Upload failed. Try again.");
  } finally {
    uploadButton.disabled = false;
    excelFile.value = "";
  }
}

// --- Ask Question ---
async function askQuestion() {
  const question = questionInput.value.trim();
  if (!question || questionInput.disabled) return;

  displayMessage(question, 'user');
  questionInput.value = '';
  disableChat("Analyzing data...");
  displayMessage('', 'ai', true);

  const provider = providerSelect.value;
  const model = provider === 'ollama' ? modelSelect.value : '';

  try {
    const response = await fetch('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, provider, model }),
    });

    const result = await response.json();
    const loadingMessage = document.getElementById('loadingMessage');
    if (loadingMessage) loadingMessage.remove();

    if (response.ok) {
      displayMessage(result.answer, 'ai');
    } else {
      displayMessage(`Error: ${result.error || 'Failed to get answer.'}`, 'ai');
    }
  } catch (error) {
    console.error("Ask error:", error);
    const loadingMessage = document.getElementById('loadingMessage');
    if (loadingMessage) loadingMessage.remove();
    displayMessage("Network error while asking. See console.", 'ai');
  } finally {
    enableChat("Ask more questions!");
  }
}

// --- Navigation ---
skipViewBtn.addEventListener("click", () => {
  chatSection.classList.remove("hidden");
  uploadContainer.classList.add("hidden");
});

backToBtn.addEventListener("click", () => {
  chatSection.classList.add("hidden");
  uploadContainer.classList.remove("hidden");
});

// --- Delete History ---
function DeleteHistory() {
  localStorage.removeItem("chatHistory");
  Swal.fire('Done', 'Chat history deleted.', 'success');
}

// --- Event Listeners ---
document.getElementById("historyButtondel").addEventListener('click', DeleteHistory);
uploadButton.addEventListener('click', uploadFile);
sendButton.addEventListener('click', askQuestion);
questionInput.addEventListener('keypress', e => {
  if (e.key === 'Enter' && !questionInput.disabled) {
    e.preventDefault();
    askQuestion();
  }
});
historyButton.addEventListener('click', toggleChatHistory);
togglePreviewButton.addEventListener('click', toggleDataPreview);

// On load
chatSection.classList.add('hidden');
uploadContainer.classList.remove('hidden');