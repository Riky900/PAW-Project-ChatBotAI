// config/gemini.js
const { GoogleGenAI } = require('@google/genai');
require('dotenv').config();

// Inisialisasi client Gemini dengan API Key dari .env
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Nama model bisa diganti lewat .env (GEMINI_MODEL) tanpa mengubah kode.
// Model lama gemini-2.5-flash sudah tidak tersedia untuk pengguna baru (error 404).
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

// Dicek setiap kali AI dipanggil (bukan sekali saat start), jadi perubahan .env langsung terbaca
const adaApiKey = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());

module.exports = {
  ai,
  MODEL_NAME,
  adaApiKey
};