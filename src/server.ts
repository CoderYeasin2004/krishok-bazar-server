import app from './app.ts';
import { connectToMongoDB } from './config/db.ts';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    connectToMongoDB();
    console.log(`Server running on port ${PORT}`);
});