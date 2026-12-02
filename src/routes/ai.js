
const express = require("express");
const rateLimit = require("express-rate-limit");

const { recommend } = require("../services/gemini");

const router = express.Router();

const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 12,
    standardHeaders: true,
    legacyHeaders: false
});

router.post("/chat", limiter, async (req, res, next) => {
    try {
        const {
            message,
            budget,
            skinType,
            concerns,
            category
        } = req.body || {};

        if (
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Bạn hãy nhập câu hỏi."
            });
        }

        console.log("========== AI REQUEST ==========");
        console.log("Message:", message);
        console.log("Budget:", budget);
        console.log("Skin type:", skinType);
        console.log("Concerns:", concerns);
        console.log("Category:", category);

        const result = await recommend({
            message: message.trim(),
            budget,
            skinType,
            concerns,
            category
        });

        console.log("========== AI RESPONSE ==========");
        console.log("Answer:", result.answer);
        console.log(
            "Recommendations:",
            result.recommendations.length
        );
        console.log(
            "Product list:",
            result.recommendations.map(product => ({
                id: product.id,
                name: product.name,
                price: product.price
            }))
        );

        return res.json({
            success: true,
            answer: result.answer,
            recommendations: result.recommendations,
            model: result.model
        });

    } catch (error) {
        console.error("AI CHAT ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Không thể tư vấn sản phẩm lúc này."
        });
    }
});

module.exports = router;
