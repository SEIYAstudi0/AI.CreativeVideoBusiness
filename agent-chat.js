// api/agent-chat.js
// Vercel Serverless Function — jembatan aman antara frontend AI Agent dan Gemini API.
//
// API Key TIDAK disimpan atau dikirim dari browser sama sekali. Key hanya dibaca dari
// environment variable GEMINI_API_KEY yang diatur di dashboard project Vercel
// (Settings → Environment Variables), sehingga key tidak pernah terlihat oleh pengguna
// atau muncul di source code / network tab browser.
//
// Endpoint ini dipanggil otomatis oleh index.html melalui fetch('/api/agent-chat', ...)
// setiap kali seorang AI Agent diajak bicara TANPA API Key kustom diisi oleh pengguna.

const GEMINI_MODEL = 'gemini-2.5-flash';

module.exports = async (req, res) => {
    // Hanya izinkan method POST
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method tidak diizinkan. Gunakan POST.' });
        return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        res.status(500).json({
            error: 'GEMINI_API_KEY belum diatur di Environment Variables project Vercel ini. ' +
                   'Buka Project Settings → Environment Variables, tambahkan GEMINI_API_KEY, lalu redeploy.'
        });
        return;
    }

    try {
        const body = req.body || {};
        const { systemInstruction, contents } = body;

        if (!Array.isArray(contents) || contents.length === 0) {
            res.status(400).json({ error: 'Field "contents" wajib diisi dan berupa array riwayat percakapan.' });
            return;
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const payload = {
            contents,
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 1024
            }
        };

        if (systemInstruction) {
            payload.systemInstruction = { parts: [{ text: systemInstruction }] };
        }

        const geminiRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await geminiRes.json().catch(() => ({}));

        if (!geminiRes.ok) {
            res.status(geminiRes.status).json({
                error: (data && data.error && data.error.message) || `Gemini API mengembalikan HTTP ${geminiRes.status}.`
            });
            return;
        }

        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
            res.status(502).json({ error: 'Respons dari Gemini API kosong atau tidak sesuai format yang diharapkan.' });
            return;
        }

        res.status(200).json({ text });
    } catch (err) {
        res.status(500).json({ error: err?.message || 'Terjadi kesalahan internal pada server.' });
    }
};
