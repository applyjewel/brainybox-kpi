// netlify/functions/auth.js
// Simple team-password authentication
// Set TEAM_PASSWORD and SESSION_TOKEN in Netlify environment variables

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  try {
    const { password } = JSON.parse(event.body || '{}');
    const TEAM_PASSWORD = process.env.TEAM_PASSWORD;
    const SESSION_TOKEN = process.env.SESSION_TOKEN;

    if (!TEAM_PASSWORD || !SESSION_TOKEN) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: 'Server not configured. Set TEAM_PASSWORD and SESSION_TOKEN in Netlify environment variables.' })
      };
    }

    if (password === TEAM_PASSWORD) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: SESSION_TOKEN, success: true })
      };
    }

    return {
      statusCode: 401,
      body: JSON.stringify({ error: 'Incorrect password. Please try again.' })
    };
  } catch (err) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Bad request' }) };
  }
};
