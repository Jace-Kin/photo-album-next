import json

package_json = {
    "name": "photo-album-next",
    "version": "1.0.0",
    "private": True,
    "main": "electron/main.js",
    "scripts": {
        "dev": "node scripts/start-dev.js",
        "dev:direct": "next dev --turbopack",
        "dev:low-memory": "node --max-old-space-size=512 scripts/start-dev.js",
        "build": "next build",
        "build:low-memory": "node --max-old-space-size=1024 node_modules/next/dist/bin/build",
        "start": "next start",
        "start:low-memory": "node --max-old-space-size=512 node_modules/next/dist/bin/start",
        "lint": "next lint",
        "test": "vitest run",
        "test:watch": "vitest",
        "db:generate": "prisma generate",
        "db:migrate": "prisma migrate dev",
        "db:push": "prisma db push",
        "db:studio": "prisma studio",
        "db:seed": "tsx prisma/seed.ts"
    },
    "dependencies": {
        "@dnd-kit/core": "^6.1.0",
        "@dnd-kit/sortable": "^10.0.0",
        "@dnd-kit/utilities": "^3.2.2",
        "@libsql/client": "^0.17.2",
        "@prisma/adapter-libsql": "^7.6.0",
        "@prisma/client": "7.6.0",
        "@radix-ui/react-dialog": "latest",
        "@radix-ui/react-dropdown-menu": "latest",
        "@radix-ui/react-label": "latest",
        "@radix-ui/react-slot": "latest",
        "@radix-ui/react-toast": "latest",
        "@radix-ui/react-tooltip": "latest",
        "@tanstack/react-query": "5.96.1",
        "@xenova/transformers": "^2.17.2",
        "class-variance-authority": "0.7.1",
        "clsx": "2.1.1",
        "date-fns": "4.1.0",
        "framer-motion": "12.38.0",
        "lucide-react": "1.7.0",
        "next": "16.2.2",
        "next-themes": "0.4.6",
        "qrcode.react": "^4.1.0",
        "react": "^19.2.4",
        "react-dom": "^19.2.4",
        "sharp": "^0.34.5",
        "sonner": "2.0.7",
        "tailwind-merge": "3.5.0",
        "uuid": "13.0.0",
        "z-ai-web-dev-sdk": "0.0.17",
        "zod": "4.3.6",
        "zustand": "5.0.12"
    },
    "devDependencies": {
        "@capacitor/android": "^8.3.0",
        "@capacitor/cli": "^8.3.0",
        "@capacitor/core": "^8.3.0",
        "@capacitor/ios": "^8.3.0",
        "@tailwindcss/postcss": "^4.2.2",
        "@types/better-sqlite3": "^7.6.13",
        "@types/node": "^25.5.0",
        "@types/react": "^19.0.1",
        "@types/react-dom": "^19.0.2",
        "@types/uuid": "^10.0.0",
        "better-sqlite3": "^12.11.1",
        "concurrently": "^9.1.2",
        "electron": "^41.1.1",
        "electron-builder": "^26.8.1",
        "eslint": "^10.1.0",
        "eslint-config-next": "16.2.2",
        "postcss": "^8.5.8",
        "prisma": "7.6.0",
        "tailwindcss": "^4.2.2",
        "tailwindcss-animate": "1.0.7",
        "tsx": "^4.19.2",
        "typescript": "^6.0.2",
        "vitest": "^4.1.10",
        "wait-on": "^9.0.4"
    },
    "build": {
        "appId": "com.princess.photoalbum",
        "productName": "My Princess Photo Album",
        "directories": {
            "output": "dist"
        },
        "files": [
            "out/**/*",
            "electron/**/*"
        ],
        "win": {
            "target": "nsis",
            "icon": "public/icon.ico"
        },
        "mac": {
            "target": "dmg",
            "icon": "public/icon.icns"
        },
        "linux": {
            "target": "AppImage",
            "icon": "public/icon.png"
        }
    }
}

with open("package.json", "w", encoding="utf-8") as f:
    json.dump(package_json, f, indent=2, ensure_ascii=False)

print("package.json rewritten successfully")
