import { analyzeChords } from "../../client/shared/chordAnalysis.js";

export function analyze(req, res) {
  res.json(analyzeChords(req.body));
}
