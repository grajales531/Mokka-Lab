import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const imgDir = path.join(__dirname, 'img');
if (!fs.existsSync(imgDir)) {
    fs.mkdirSync(imgDir);
}

// Function to generate a simple beautiful SVG icon
function generateSVG(name, category, color1, color2, iconType) {
    let iconMarkup = '';

    if (iconType === 'cup') {
        iconMarkup = `
        <!-- Cup -->
        <path d="M60,110 C60,140 100,140 100,110 L60,110 Z" fill="#ffffff" opacity="0.3"/>
        <path d="M50,70 L110,70 L100,110 L60,110 Z" fill="${color2}"/>
        <path d="M105,75 C115,75 120,85 120,90 C120,95 115,100 105,100" stroke="${color2}" stroke-width="6" fill="none"/>
        <path d="M45,65 L115,65 C115,65 118,70 115,70 L45,70 C42,70 45,65 45,65 Z" fill="#ffffff" opacity="0.9"/>
        <!-- Steam -->
        <path d="M65,55 Q70,45 65,35" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.6"/>
        <path d="M80,52 Q85,42 80,32" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.6"/>
        <path d="M95,55 Q100,45 95,35" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.6"/>
        `;
    } else if (iconType === 'plate') {
        iconMarkup = `
        <!-- Plate -->
        <ellipse cx="80" cy="95" rx="55" ry="18" fill="#ffffff" opacity="0.3"/>
        <ellipse cx="80" cy="92" rx="48" ry="14" fill="#f5f5f5"/>
        <!-- Food item -->
        <path d="M50,85 Q80,60 110,85 Z" fill="${color2}"/>
        <circle cx="80" cy="80" r="10" fill="${color1}"/>
        `;
    } else if (iconType === 'sweet') {
        iconMarkup = `
        <!-- Cookie / Sweet -->
        <circle cx="80" cy="85" r="35" fill="${color2}"/>
        <!-- Choco chips -->
        <circle cx="65" cy="70" r="4" fill="${color1}"/>
        <circle cx="95" cy="75" r="4" fill="${color1}"/>
        <circle cx="75" cy="95" r="4" fill="${color1}"/>
        <circle cx="85" cy="80" r="4" fill="${color1}"/>
        <circle cx="60" cy="85" r="4" fill="${color1}"/>
        `;
    } else if (iconType === 'cold-drink') {
        iconMarkup = `
        <!-- Glass -->
        <path d="M55,60 L105,60 L95,120 L65,120 Z" fill="${color2}" opacity="0.8"/>
        <!-- Liquid -->
        <path d="M58,75 L102,75 L96,117 L64,117 Z" fill="${color1}"/>
        <!-- Straw -->
        <line x1="75" y1="110" x2="95" y2="40" stroke="#ff6b6b" stroke-width="6" stroke-linecap="round"/>
        <!-- Ice cube -->
        <rect x="70" y="85" width="12" height="12" rx="2" fill="#ffffff" opacity="0.5"/>
        `;
    } else if (iconType === 'extra') {
        iconMarkup = `
        <!-- Sparkle or star for extra -->
        <path d="M80,50 L85,75 L110,80 L85,85 L80,110 L75,85 L50,80 L75,75 Z" fill="${color2}"/>
        <circle cx="80" cy="80" r="8" fill="#ffffff" opacity="0.8"/>
        `;
    } else {
        // Default box/dish
        iconMarkup = `
        <rect x="45" y="60" width="70" height="50" rx="10" fill="${color2}"/>
        <circle cx="80" cy="85" r="15" fill="${color1}"/>
        `;
    }

    const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="100%" height="100%">
        <!-- Background -->
        <defs>
            <linearGradient id="grad_${name.replace(/\s+/g, '_')}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:${color1};stop-opacity:1" />
                <stop offset="100%" style="stop-color:${color2};stop-opacity:1" />
            </linearGradient>
        </defs>
        <rect width="160" height="160" rx="20" fill="url(#grad_${name.replace(/\s+/g, '_')})"/>
        
        ${iconMarkup}

        <!-- Text Label -->
        <text x="80" y="145" font-family="'Montserrat', sans-serif" font-size="10" font-weight="bold" fill="#ffffff" text-anchor="middle" letter-spacing="1">
            ${name.toUpperCase()}
        </text>
    </svg>
    `;

    return svg;
}

const products = [
  { name: "capuchino", category: "Bebidas", c1: "#3c2a21", c2: "#8f5c38", icon: "cup" },
  { name: "americano", category: "Bebidas", c1: "#1c110b", c2: "#4a321a", icon: "cup" },
  { name: "hotcakes", category: "Desayunos", c1: "#e07a5f", c2: "#f4a261", icon: "plate" },
  { name: "chilaquiles", category: "Desayunos", c1: "#264653", c2: "#2a9d8f", icon: "plate" },
  { name: "sandwich", category: "Almuerzos", c1: "#457b9d", c2: "#a8dadc", icon: "plate" },
  { name: "panini", category: "Almuerzos", c1: "#e76f51", c2: "#f4a261", icon: "plate" },
  { name: "hamburguesa", category: "Cenas", c1: "#1d3557", c2: "#457b9d", icon: "plate" },
  { name: "cheesecake", category: "Postres", c1: "#6d597a", c2: "#b56576", icon: "sweet" },
  { name: "crepa", category: "Cenas", c1: "#dda15e", c2: "#bc6c25", icon: "plate" },
  { name: "tacos", category: "Almuerzos", c1: "#e76f51", c2: "#2a9d8f", icon: "plate" },
  { name: "omelette", category: "Desayunos", c1: "#f4a261", c2: "#e9c46a", icon: "plate" },
  { name: "ensalada", category: "Almuerzos", c1: "#2a9d8f", c2: "#e76f51", icon: "plate" },
  { name: "tacos_dorados", category: "Cenas", c1: "#e76f51", c2: "#264653", icon: "plate" },
  { name: "helado", category: "Postres", c1: "#b56576", c2: "#eaac8b", icon: "sweet" },
  { name: "tarta", category: "Postres", c1: "#bc6c25", c2: "#dda15e", icon: "sweet" },
  { name: "galleta", category: "Postres", c1: "#4a3728", c2: "#b88a44", icon: "sweet" },
  { name: "muffin", category: "Postres", c1: "#3d314a", c2: "#705d8f", icon: "sweet" },
  { name: "brownie", category: "Postres", c1: "#1f1610", c2: "#543018", icon: "sweet" },
  { name: "chocolate", category: "Bebidas", c1: "#2d1607", c2: "#6b3711", icon: "cup" },
  { name: "jugo", category: "Bebidas", c1: "#ffb703", c2: "#fb8500", icon: "cold-drink" },
  { name: "limonada", category: "Bebidas", c1: "#8ecae6", c2: "#219ebc", icon: "cold-drink" },
  { name: "chai", category: "Bebidas", c1: "#7f5539", c2: "#9c6644", icon: "cup" },
  { name: "latte", category: "Bebidas", c1: "#b5838d", c2: "#ffb5a7", icon: "cup" },
  { name: "azucar", category: "Extras", c1: "#e5e5e5", c2: "#a5a5a5", icon: "extra" },
  { name: "crema", category: "Extras", c1: "#f4f3ee", c2: "#bcb8b1", icon: "extra" },
  { name: "mantequilla", category: "Extras", c1: "#ffea00", c2: "#ffc300", icon: "extra" },
  { name: "mermelada", category: "Extras", c1: "#d90429", c2: "#ef233c", icon: "extra" },
  { name: "pan", category: "Extras", c1: "#8c6239", c2: "#d9b48f", icon: "extra" },
  { name: "queso", category: "Extras", c1: "#ff9f1c", c2: "#ffbf69", icon: "extra" },
  { name: "salsa", category: "Extras", c1: "#606c38", c2: "#283618", icon: "extra" },
  { name: "vainilla", category: "Extras", c1: "#d4a373", c2: "#e9edc9", icon: "extra" },
  { name: "papas", category: "Extras", c1: "#ffc8dd", c2: "#ffafcc", icon: "extra" }
];

products.forEach(p => {
    const filename = `${p.name}.svg`;
    const filepath = path.join(imgDir, filename);
    const content = generateSVG(p.name, p.category, p.c1, p.c2, p.icon);
    fs.writeFileSync(filepath, content);
    console.log(`Generated ${filename}`);
});
console.log('All SVGs generated successfully.');
