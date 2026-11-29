// Dijalankan sebelum semua test: pakai API key palsu supaya tidak memanggil Gemini asli
process.env.GEMINI_API_KEY = 'test-key-palsu';
process.env.NODE_ENV = 'test';
