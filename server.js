const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/analyse', async (req, res) => {
    const { url } = req.body;

    if (!url) {
        return res.status(400).json({ success: false, error: 'URL manquante' });
    }

    try {
        const targetUrl = url.startsWith('http') ? url : `https://${url}`;

        const response = await fetch(targetUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 (TACTAC Scanner Bot)' },
            timeout: 10000
        });

        const html = await response.text();
        const finalUrl = response.url || targetUrl;
        const isHttps = finalUrl.startsWith('https');

        // --- Détections réelles dans le code source ---
        const analyticsDetected = /gtag\(|googletagmanager\.com|google-analytics\.com/i.test(html);
        const pixelDetected = /fbq\(|connect\.facebook\.net.*fbevents/i.test(html);
        const hasCart = /add-to-cart|panier|cart|checkout|woocommerce|shopify/i.test(html);
        const hasForm = /<form/i.test(html);

        const isEcommerce = hasCart;

        // --- Scoring basé sur ce qu'on a réellement trouvé ---
        let conversionScore = 40;
        if (hasForm) conversionScore += 15;
        if (hasCart) conversionScore += 15;
        if (isHttps) conversionScore += 10;
        if (html.length > 5000) conversionScore += 10; // contenu substantiel
        conversionScore = Math.min(95, conversionScore);

        let trackingScore = 20;
        if (analyticsDetected) trackingScore += 40;
        if (pixelDetected) trackingScore += 40;
        trackingScore = Math.min(95, trackingScore);

        res.json({
            success: true,
            url: new URL(finalUrl).hostname,
            isEcommerce,
            scores: {
                conversion: conversionScore,
                tracking: trackingScore
            },
            analyticsDetected,
            pixelDetected,
            isHttps
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({
            success: false,
            error: "Impossible d'analyser ce site (URL invalide ou site inaccessible)"
        });
    }
});

app.get('/', (req, res) => res.send('TACTAC Scanner API ✅'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Serveur lancé sur le port ${PORT}`));
