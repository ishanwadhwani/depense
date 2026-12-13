import "dotenv/config"; // must run before ./app so routes see JWT_SECRET etc.
import app from "./app";

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
