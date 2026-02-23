# Deployment Guide

## Netlify Deployment

This project is configured for easy deployment on Netlify.

### Prerequisites

- Node.js 18+
- Git repository connected to Netlify

### Automatic Deployment

1. **Connect your repository to Netlify**
   - Go to https://app.netlify.com
   - Click "New site from Git"
   - Select your repository
   - Netlify will automatically detect the build configuration

2. **Build Settings**
   - Build command: `npm run build`
   - Publish directory: `zk-battleship/frontend/dist`
   - Base directory: `zk-battleship/frontend`

These are already configured in `netlify.toml`

### Manual Deployment

```bash
# Install dependencies
npm install
npm run install:all

# Build the frontend
npm run build

# The dist folder will be created at zk-battleship/frontend/dist
# Deploy this folder to Netlify
```

### Environment Variables

If you need environment variables (e.g., for API endpoints), add them in Netlify:

1. Go to Site settings → Build & deploy → Environment
2. Add your variables
3. Redeploy

### Local Development

```bash
npm run dev
```

This will start the development server at http://localhost:5173

### Project Structure

```
.
├── netlify.toml              # Netlify configuration
├── package.json              # Root package.json
├── zk-battleship/
│   ├── frontend/             # React app (deployed)
│   │   ├── src/
│   │   ├── package.json
│   │   └── vite.config.ts
│   ├── circuits/             # Noir circuits (reference)
│   └── contracts/            # Soroban contracts (reference)
└── README.md
```

### Troubleshooting

**Build fails with "Cannot find module"**
- Ensure all dependencies are installed: `npm run install:all`
- Check that `zk-battleship/frontend/package.json` has all required dependencies

**Frontend not loading**
- Check that the publish directory is correct: `zk-battleship/frontend/dist`
- Verify the base directory is set to: `zk-battleship/frontend`

**Wallet not connecting**
- Ensure Freighter is installed in your browser
- Check browser console for errors
- Verify the Stellar network configuration in `src/lib/config.ts`
