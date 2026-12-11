import {
  readPracticeData,
  writePracticeData,
} from "../models/practiceModel.js";

export async function getPractice(_req, res) {
  try {
    res.json(await readPracticeData());
  } catch (error) {
    console.error("Could not read practice tracker:", error);
    res.status(500).json({ error: "Practice data could not be loaded." });
  }
}

export async function savePractice(req, res) {
  const { songs, sessions } = req.body || {};
  if (!Array.isArray(songs) || !Array.isArray(sessions)) {
    return res
      .status(400)
      .json({ error: "Expected songs and sessions arrays." });
  }

  try {
    await writePracticeData({ songs, sessions });
    res.json({ ok: true });
  } catch (error) {
    console.error("Could not save practice tracker:", error);
    res.status(500).json({ error: "Practice data could not be saved." });
  }
}
