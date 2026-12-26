import 'dotenv/config';

const getEnvValue = (key: string) => {
    const value = process.env[key];
    return value;
}

export const getGeminiKey = () => {
    const values = {
        gemini_api_key: getEnvValue('GEMINI_API_KEY'),
        gemini_model: getEnvValue('GEMINI_MODEL'),
    }
    return values;
}
