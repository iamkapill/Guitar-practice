import app from "./app.js";

const port = process.env.PORT || 3101;

app.listen(port, () => console.log(`Tonewood API listening on ${port}`));
