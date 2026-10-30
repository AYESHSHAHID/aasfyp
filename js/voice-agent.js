/**
 * AAS Voice Agent & Assistant Module
 * Powered by Web Speech API, Text-to-Speech synthesis & real-time audio waveform visualizer.
 */
class VoiceAgent {
  constructor() {
    this.isListening = false;
    this.isSpeaking = false;
    this.recognition = null;
    this.synth = window.speechSynthesis || null;
    this.selectedVoiceModel = 'Whisper-v3 Executive (Calm Neutral)';
    this.transcripts = [
      {
        sender: 'ai',
        text: 'Good morning, Executive. I am your AAS AI Assistant. I have audited your schedule, unread emails, and social media queue for today. How may I assist you?',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];

    this.initSpeechRecognition();
    this.initWaveformCanvas();
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US';

      this.recognition.onstart = () => {
        this.isListening = true;
        this.updateMicUI();
        this.triggerNotification('🎙️ Voice Agent listening...', 'info');
      };

      this.recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const liveTextElement = document.getElementById('live-transcript-text');
        if (liveTextElement) {
          liveTextElement.innerText = finalTranscript || interimTranscript || 'Listening...';
        }

        if (finalTranscript) {
          this.processUserCommand(finalTranscript);
        }
      };

      this.recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        this.isListening = false;
        this.updateMicUI();
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.updateMicUI();
      };
    } else {
      console.warn('Web Speech API not supported in this browser. Fallback interactive mode active.');
    }
  }

  toggleListening() {
    if (!this.recognition) {
      this.simulateVoicePrompt();
      return;
    }

    if (this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    } else {
      try {
        this.recognition.start();
      } catch (err) {
        console.warn('Error starting recognition:', err);
        this.simulateVoicePrompt();
      }
    }
    this.updateMicUI();
  }

  simulateVoicePrompt(customPrompt) {
    const prompts = [
      "Summarize my unread emails and flag high-priority updates",
      "Schedule a 30-minute sync with the design team tomorrow at 2 PM",
      "Draft a LinkedIn post announcing our Q3 Growth Milestone",
      "What is our AI Task Automation ROI this week?",
      "Set a memory rule: Never book meetings on Friday afternoons"
    ];

    const promptText = customPrompt || prompts[Math.floor(Math.random() * prompts.length)];

    this.isListening = true;
    this.updateMicUI();

    const liveTextElement = document.getElementById('live-transcript-text');
    if (liveTextElement) {
      liveTextElement.innerText = promptText;
    }

    setTimeout(() => {
      this.isListening = false;
      this.updateMicUI();
      this.processUserCommand(promptText);
    }, 1500);
  }

  processUserCommand(text) {
    // Record user transcript
    this.transcripts.push({
      sender: 'user',
      text: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    this.renderTranscripts();

    // Determine AI response based on command intent
    let responseText = '';
    const lower = text.toLowerCase();

    if (lower.includes('email') || lower.includes('inbox') || lower.includes('summarize')) {
      responseText = "I have scanned your 14 unread emails. 2 require your immediate decision: 1) Board Deck approval from Sarah, and 2) AWS Infrastructure renewal quote. Shall I draft responses?";
    } else if (lower.includes('schedule') || lower.includes('meeting') || lower.includes('sync')) {
      responseText = "I found an open 30-minute slot tomorrow at 2:00 PM EST between your focus blocks. Calendar invite drafted for the design team.";
    } else if (lower.includes('post') || lower.includes('linkedin') || lower.includes('tweet') || lower.includes('social')) {
      responseText = "Drafted LinkedIn post: '🚀 Excited to share AAS has hit 142% MoM growth in executive time automation!' Added to your Social Media Queue for review.";
      if (window.appState) {
        window.appState.addSocialDraft(responseText);
      }
    } else if (lower.includes('roi') || lower.includes('analytics') || lower.includes('time') || lower.includes('efficiency')) {
      responseText = "This week, AAS automated 42.5 hours of routine tasks, boosting overall meeting efficiency to 94/100 and saving an estimated $4,250 in executive time.";
    } else if (lower.includes('rule') || lower.includes('memory') || lower.includes('friday')) {
      responseText = "Executive rule saved to Memory Hub: 'No meeting requests will be accepted on Friday afternoons after 1:00 PM.'";
    } else {
      responseText = `I have received your request: "${text}". Executive workflows updated and aligned with your active rules.`;
    }

    setTimeout(() => {
      this.transcripts.push({
        sender: 'ai',
        text: responseText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      this.renderTranscripts();
      this.speakText(responseText);
    }, 600);
  }

  speakText(text) {
    if (!this.synth) return;

    this.synth.cancel(); // Stop any ongoing speech
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = this.synth.getVoices();
    const englishVoice = voices.find(v => v.lang.includes('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha')));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.onstart = () => {
      this.isSpeaking = true;
      if (window.shaderEngine) window.shaderEngine.setAudioActivity(0.8);
    };

    utterance.onend = () => {
      this.isSpeaking = false;
      if (window.shaderEngine) window.shaderEngine.setAudioActivity(0);
    };

    this.synth.speak(utterance);
  }

  updateMicUI() {
    const micButtons = document.querySelectorAll('.mic-button');
    micButtons.forEach(btn => {
      if (this.isListening) {
        btn.classList.add('listening');
      } else {
        btn.classList.remove('listening');
      }
    });

    const statusBadge = document.getElementById('voice-status-badge');
    if (statusBadge) {
      statusBadge.innerText = this.isListening ? 'Listening (Whisper Speech-to-Text)' : 'Voice Agent Ready';
      statusBadge.className = this.isListening ? 'badge-status badge-active' : 'badge-status badge-purple';
    }
  }

  renderTranscripts() {
    const container = document.getElementById('transcript-container');
    if (!container) return;

    container.innerHTML = this.transcripts.map(t => {
      if (t.sender === 'user') {
        return `
          <div class="flex justify-end mb-4">
            <div class="max-w-lg bg-indigo-600/30 border border-indigo-500/40 rounded-2xl rounded-tr-sm p-4 backdrop-blur-md">
              <div class="text-xs text-indigo-300 mb-1 flex items-center gap-1 justify-end">
                <span>Executive</span> • <span>${t.time}</span>
              </div>
              <p class="text-sm text-white font-medium">${t.text}</p>
            </div>
          </div>
        `;
      } else {
        return `
          <div class="flex justify-start mb-4 gap-3">
            <div class="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-cyan-400 text-sm">smart_toy</span>
            </div>
            <div class="max-w-xl bg-white/5 border border-white/10 rounded-2xl rounded-tl-sm p-4 backdrop-blur-md">
              <div class="text-xs text-cyan-400 mb-1 flex items-center gap-1">
                <span class="font-bold">AAS Voice Core</span> • <span>${t.time}</span>
              </div>
              <p class="text-sm text-gray-200 leading-relaxed">${t.text}</p>
            </div>
          </div>
        `;
      }
    }).join('');

    container.scrollTop = container.scrollHeight;
  }

  initWaveformCanvas() {
    const canvas = document.getElementById('waveform-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let phase = 0;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;

      ctx.beginPath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.isListening ? '#ff4757' : (this.isSpeaking ? '#00e5ff' : '#6c63ff');

      const amplitude = this.isListening ? 20 : (this.isSpeaking ? 15 : 4);
      const frequency = 0.04;

      for (let x = 0; x < width; x++) {
        const y = centerY + Math.sin(x * frequency + phase) * amplitude * Math.sin(x / width * Math.PI);
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();
      phase += 0.08;
      requestAnimationFrame(draw);
    };

    draw();
  }

  triggerNotification(msg, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl backdrop-blur-xl border border-white/20 shadow-2xl text-sm font-semibold flex items-center gap-2 ${type === 'info' ? 'bg-indigo-900/80 text-indigo-200' : 'bg-emerald-900/80 text-emerald-200'}`;
    toast.innerHTML = `<span class="material-symbols-outlined text-base">info</span> ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
}

window.VoiceAgent = VoiceAgent;
