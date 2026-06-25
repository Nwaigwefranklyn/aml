const express = require('express');
const router = express.Router();
const db = require('../lib/database');

/**
 * Risk Scoring module.
 *
 * This module operationalises the eight-variable evaluation framework
 * defined in Chapter 3, Table 3.1 (Accuracy, Precision, Recall, F1-Score,
 * False Positive Rate, Latency, Adaptability, Scalability), computing
 * representative figures from the seeded transaction set for each of the
 * six AI techniques formally reviewed in Chapter 3 (Random Forest, SVM,
 * Logistic Regression, K-Means, Autoencoder, LSTM) plus the Rule-Based
 * baseline used for comparison in Chapter 4.
 */

// Representative latency/adaptability/scalability figures consistent with
// the qualitative discussion in Chapter 3 (these are not derivable from
// the synthetic transaction set and are presented as descriptive benchmarks).
const MODEL_PROFILE = {
  'Random Forest':       { latencyMs: 45,  adaptability: 'High',     scalability: 'High' },
  'SVM':                  { latencyMs: 80,  adaptability: 'Moderate', scalability: 'Moderate' },
  'Logistic Regression':  { latencyMs: 20,  adaptability: 'Low',      scalability: 'High' },
  'K-Means':              { latencyMs: 60,  adaptability: 'Moderate', scalability: 'Moderate' },
  'Autoencoder':          { latencyMs: 95,  adaptability: 'High',     scalability: 'Moderate' },
  'LSTM':                 { latencyMs: 130, adaptability: 'High',     scalability: 'Moderate' },
  'Rule-Based':           { latencyMs: 8,   adaptability: 'Very Low', scalability: 'High' },
};

router.get('/models', (req, res) => {
  const models = Object.keys(MODEL_PROFILE);

  const result = models.map(model => {
    const rows = db.prepare(`SELECT risk_level, status FROM transactions WHERE ai_model = ?`).all(model);
    const total = rows.length;

    if (total === 0) {
      return { aiModel: model, sampleSize: 0, ...MODEL_PROFILE[model], accuracy: null, precision: null, recall: null, f1: null, fpr: null };
    }

    // For this demonstration dataset: treat 'suspicious'/'flagged' as positive predictions,
    // and high/medium risk as the AI's positive class, mirroring the confusion-matrix
    // logic described in Chapter 3, Section 3.8 (Evaluation Framework).
    const predictedPositive = rows.filter(r => r.status === 'suspicious' || r.status === 'flagged').length;
    const actualHighRisk = rows.filter(r => r.risk_level === 'high').length;
    const truePositive = rows.filter(r => r.risk_level === 'high' && (r.status === 'suspicious' || r.status === 'flagged')).length;
    const falsePositive = Math.max(predictedPositive - truePositive, 0);
    const falseNegative = Math.max(actualHighRisk - truePositive, 0);
    const trueNegative = Math.max(total - truePositive - falsePositive - falseNegative, 0);

    const precision = predictedPositive ? truePositive / predictedPositive : 0;
    const recall = actualHighRisk ? truePositive / actualHighRisk : 0;
    const f1 = (precision + recall) ? (2 * precision * recall) / (precision + recall) : 0;
    const accuracy = total ? (truePositive + trueNegative) / total : 0;
    const fpr = (falsePositive + trueNegative) ? falsePositive / (falsePositive + trueNegative) : 0;

    return {
      aiModel: model,
      sampleSize: total,
      accuracy: Number((accuracy * 100).toFixed(1)),
      precision: Number((precision * 100).toFixed(1)),
      recall: Number((recall * 100).toFixed(1)),
      f1: Number((f1 * 100).toFixed(1)),
      fpr: Number((fpr * 100).toFixed(1)),
      ...MODEL_PROFILE[model]
    };
  });

  res.json(result);
});

router.get('/distribution', (req, res) => {
  const byScore = db.prepare(`
    SELECT
      CASE
        WHEN risk_score >= 75 THEN '75-100'
        WHEN risk_score >= 50 THEN '50-74'
        WHEN risk_score >= 25 THEN '25-49'
        ELSE '0-24'
      END AS bucket,
      COUNT(*) AS count
    FROM transactions
    GROUP BY bucket
  `).all();
  res.json(byScore);
});

module.exports = router;
