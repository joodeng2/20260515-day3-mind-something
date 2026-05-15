document.addEventListener('DOMContentLoaded', () => {
  const textInput = document.getElementById('text-input');
  const analyzeBtn = document.getElementById('analyze-btn');
  const errorBox = document.getElementById('error-box');
  const resultCard = document.getElementById('result-card');
  
  const sentimentBadge = document.getElementById('sentiment-badge');
  const confidenceValue = document.getElementById('confidence-value');
  const reasonText = document.getElementById('reason-text');

  const TRANSLATIONS = {
    positive: '긍정',
    negative: '부정',
    neutral: '중립'
  };

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
    resultCard.classList.add('hidden');
  };

  const hideError = () => {
    errorBox.classList.add('hidden');
  };

  const showResult = (data) => {
    sentimentBadge.textContent = TRANSLATIONS[data.sentiment] || '알 수 없음';
    sentimentBadge.className = `badge ${data.sentiment}`;
    
    confidenceValue.textContent = `${data.confidence}%`;
    reasonText.textContent = data.reason;

    resultCard.classList.remove('hidden');
  };

  analyzeBtn.addEventListener('click', async () => {
    const text = textInput.value.trim();

    hideError();
    resultCard.classList.add('hidden');

    if (!text) {
      showError('분석할 문장을 입력해주세요.');
      return;
    }

    if (text.length > 1000) {
      showError('문장은 최대 1000자까지 입력 가능합니다.');
      return;
    }

    // Set Loading state
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = '분석 중...';

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '서버 응답 오류가 발생했습니다.');
      }

      showResult(data);

    } catch (error) {
      showError(error.message || '네트워크 오류가 발생했습니다.');
    } finally {
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = '분석하기';
    }
  });
});
