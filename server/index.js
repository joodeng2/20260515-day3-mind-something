require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { OpenAI } = require('openai');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// OpenAI Setup
let openai;
if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'YOUR_OPENAI_API_KEY_HERE') {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
} else {
  console.warn("⚠️ Warning: OPENAI_API_KEY is missing or invalid. /api/analyze will fail.");
}

// Supabase Setup
let supabase = null;
if (
  process.env.SUPABASE_URL && process.env.SUPABASE_URL !== 'YOUR_SUPABASE_URL_HERE' &&
  process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY !== 'YOUR_SUPABASE_SERVICE_ROLE_KEY_HERE'
) {
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
} else {
  console.warn("⚠️ Warning: Supabase credentials missing. Logs will not be saved.");
}

app.post('/api/analyze', async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || typeof text !== 'string' || text.trim() === '') {
      return res.status(400).json({ error: '유효한 텍스트를 입력해주세요.' });
    }

    if (text.length > 1000) {
      return res.status(400).json({ error: '텍스트는 1000자를 초과할 수 없습니다.' });
    }

    if (!openai) {
      return res.status(500).json({ error: '서버 설정 오류: OpenAI API Key가 설정되지 않았습니다.' });
    }

    // OpenAI API Request using Structured Outputs
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-2024-08-06",
      messages: [
        {
          role: "system",
          content: "너는 한국어 텍스트 감성 분석기다. 사용자 텍스트를 positive, negative, neutral 중 하나로 분류한다. confidence는 0부터 100 사이의 정수로 작성한다. reason은 한국어로 한 문장만 작성한다. 과장하지 말고 텍스트 근거만 사용한다."
        },
        {
          role: "user",
          content: text
        }
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "sentiment_analysis",
          schema: {
            type: "object",
            properties: {
              sentiment: {
                type: "string",
                enum: ["positive", "negative", "neutral"]
              },
              confidence: {
                type: "integer"
              },
              reason: {
                type: "string"
              }
            },
            required: ["sentiment", "confidence", "reason"],
            additionalProperties: false
          },
          strict: true
        }
      }
    });

    const result = JSON.parse(completion.choices[0].message.content);

    // Save to Supabase (non-blocking)
    if (supabase) {
      supabase.from('sentiment_logs').insert([{
        input_text: text,
        sentiment: result.sentiment,
        confidence: result.confidence,
        reason: result.reason
      }]).then(({ error }) => {
        if (error) {
          console.error("Supabase Save Error:", error.message);
        }
      });
    }

    return res.json(result);

  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ error: "분석 중 문제가 발생했습니다. 잠시 후 다시 시도해주세요." });
  }
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
