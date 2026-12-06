require("dotenv").config();

const app = require("./app");
const dbConnect = require("./dbConnect/dbConnect");

const PORT = process.env.PORT || 5001;

async function startServer() {
  try {
    await dbConnect();

    app.listen(PORT, () => {
      console.log(`JobTrack server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error(
      "Server startup failed. Check MongoDB configuration and Atlas access.",
    );
    console.error(`Error type: ${error.name}`);
    process.exit(1);
  }
}

startServer();
