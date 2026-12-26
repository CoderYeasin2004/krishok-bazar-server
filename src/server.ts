import app from './app.ts';
import { connectToMongoDB } from './config/db.ts';

app.listen(5000, () => {
    connectToMongoDB();
    console.log("Server running on port 5000");
});