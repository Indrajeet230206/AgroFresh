// AI Controller
const fs = require('fs');
const https = require('https');
const http = require('http');
const { GoogleGenerativeAI } = require('@google/generative-ai');

function getImageBuffer(url) {
  const isHttps = url.startsWith('https:');
  const client = isHttps ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to load image: status code ${res.statusCode}`));
        res.resume();
        return;
      }
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
    });
    req.on('error', (err) => {
      reject(err);
    });
    req.end();
  });
}

const ALLOWED_AI_TAGS = new Set([
  'strong', 'b', 'em', 'i', 'p', 'br', 'ul', 'ol', 'li', 'h3', 'h4'
]);

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeAiHtml(raw) {
  if (!raw) return '';
  // Strip dangerous block tags along with their contents
  let cleaned = String(raw)
    .replace(/<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, '');

  // Keep only allowlisted formatting tags with zero attributes; escape everything else
  let result = '';
  let lastIndex = 0;
  const tagRegex = /<(\/?)([a-zA-Z0-9]+)(?:\s[^>]*)?\/?>/g;
  let match;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    result += escapeHtml(cleaned.slice(lastIndex, match.index));
    const isClosing = match[1] === '/';
    const tagName = match[2].toLowerCase();
    if (ALLOWED_AI_TAGS.has(tagName)) {
      if (tagName === 'br') {
        result += isClosing ? '' : '<br>';
      } else {
        result += isClosing ? `</${tagName}>` : `<${tagName}>`;
      }
    }
    lastIndex = tagRegex.lastIndex;
  }
  result += escapeHtml(cleaned.slice(lastIndex));
  return result;
}

async function analyzeImageWithGemini(file, modelName, prompt) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: modelName });

  let imageBuffer;
  if (file.path.startsWith('http')) {
    imageBuffer = await getImageBuffer(file.path);
  } else {
    imageBuffer = fs.readFileSync(file.path);
  }

  const imagePart = {
    inlineData: {
      data: imageBuffer.toString('base64'),
      mimeType: file.mimetype
    }
  };

  const result = await model.generateContent([prompt, imagePart]);
  return sanitizeAiHtml(result.response.text());
}

exports.getDiseaseAI = (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        req.flash('error', 'Please log in as a Farmer to use AI tools.');
        return res.redirect('/login');
    }
    res.render('farmer/disease-ai', { aiResult: null });
};

exports.postDiseaseAI = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        return res.redirect('/login');
    }

    if (!req.file) {
        req.flash('error', 'Please upload an image to analyze.');
        return res.redirect('/farmer/disease-ai');
    }

    try {
        const prompt = `You are an expert agricultural scientist. Look closely at this image of a plant.
        1. Identify the plant if possible.
        2. Identify any visible diseases, pests, or deficiencies.
        3. Suggest low-cost, effective treatments or farming practices to fix it.
        Format your response in simple HTML using <strong> for bolding and <ul>/<li> for lists so it looks good on a webpage. Do not use markdown backticks.`;

        const responseText = await analyzeImageWithGemini(req.file, 'gemini-2.5-flash', prompt);

        res.render('farmer/disease-ai', {
            aiResult: responseText,
            uploadedImage: req.file.path
        });

    } catch (error) {
        console.error('AI Error:', error);
        req.flash('error', 'The AI could not analyze the image. Please try a different photo.');
        res.redirect('/farmer/disease-ai');
    }
};

exports.getSoilAI = (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        req.flash('error', 'Please log in as a Farmer to use AI tools.');
        return res.redirect('/login');
    }
    res.render('farmer/soil-ai', { aiResult: null });
};

exports.postSoilAI = async (req, res) => {
    if (!req.session.userId || req.session.role !== 'farmer') {
        return res.redirect('/login');
    }

    if (!req.file) {
        req.flash('error', 'Please upload an image to analyze.');
        return res.redirect('/farmer/soil-ai');
    }

    try {
        const prompt = `You are an expert agronomist and soil scientist. Look closely at this image of soil/terrain.
        1. Identify the likely soil type (e.g., loamy, clay, sandy, laterite, etc.) based on visual characteristics like color and texture.
        2. Estimate the typical pH range for this type of soil.
        3. Recommend the best vegetables, fruits, or grains that thrive in this specific soil and pH.
        4. Suggest one organic method to improve this soil's fertility.
        Format your response in simple HTML using <strong> for bolding and <ul>/<li> for lists. Do not use markdown backticks.`;

        const responseText = await analyzeImageWithGemini(req.file, 'gemini-2.5-flash-lite', prompt);

        res.render('farmer/soil-ai', {
            aiResult: responseText,
            uploadedImage: req.file.path
        });

    } catch (error) {
        console.error('Soil AI Error:', error);
        req.flash('error', 'The AI could not analyze the soil image. Please try a different photo.');
        res.redirect('/farmer/soil-ai');
    }
};