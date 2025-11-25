# 🚀 Guía Rápida de Instalación

## Paso 1: Instalar Node.js

Si no tienes Node.js instalado:

- **Descarga**: [nodejs.org](https://nodejs.org/)
- **Versión recomendada**: Node.js 18 o superior

## Paso 2: Instalar herramientas necesarias

### ffmpeg

**Windows:**
```bash
# Opción 1: Chocolatey
choco install ffmpeg

# Opción 2: Descarga manual
# Ve a https://ffmpeg.org/download.html
# Descarga y agrega a PATH
```

**Mac:**
```bash
brew install ffmpeg
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt update
sudo apt install ffmpeg
```

### Whisper

**Opción A - Whisper Python (Recomendado para empezar):**
```bash
pip install openai-whisper
```

**Opción B - Whisper.cpp:**
- Descarga desde [whisper.cpp releases](https://github.com/ggerganov/whisper.cpp/releases)
- Extrae y agrega el ejecutable a tu PATH

## Paso 3: Instalar pnpm (si no lo tienes)

Si no tienes pnpm instalado:

```bash
npm install -g pnpm
```

O usando otros métodos:
- **Windows (PowerShell)**: `iwr https://get.pnpm.io/install.ps1 -useb | iex`
- **Mac/Linux**: `curl -fsSL https://get.pnpm.io/install.sh | sh -`
- **Más opciones**: [pnpm.io/installation](https://pnpm.io/installation)

## Paso 4: Instalar dependencias del proyecto

```bash
pnpm install
```

## Paso 5: Verificar instalación

```bash
# Verificar ffmpeg
ffmpeg -version

# Verificar Whisper
whisper --version
# O
python -m whisper --version
```

## Paso 6: Ejecutar la aplicación

### Modo Desarrollo:
```bash
pnpm dev
```

### Modo Producción:
```bash
pnpm build
pnpm start
```

## ✅ Verificación en la App

Cuando abras la aplicación, verás el estado de las herramientas:
- ✅ **ffmpeg: ✓ Disponible** → Listo para usar
- ✅ **Whisper: ✓ Disponible** → Listo para usar

Si ves ❌, vuelve a verificar la instalación en los pasos 2 y 4.

## 🆘 Problemas Comunes

### "ffmpeg no se reconoce como comando"
- **Windows**: Asegúrate de agregar ffmpeg a tu PATH. Reinicia la terminal.
- **Mac/Linux**: Verifica la instalación con `which ffmpeg`

### "whisper no se reconoce como comando"
- Instala Whisper con `pip install openai-whisper`
- O asegúrate de que whisper.cpp esté en tu PATH

### "pnpm install falla"
- Actualiza pnpm: `npm install -g pnpm@latest`
- Limpia cache: `pnpm store prune`
- Intenta de nuevo: `pnpm install`
- Si el problema persiste, elimina `node_modules` y `pnpm-lock.yaml` y vuelve a instalar

### "Electron failed to install correctly" (Error común con pnpm)

Este es un problema común cuando se usa pnpm con Electron. Soluciones:

**Opción 1 - Usar el script de reparación (Más fácil):**
```powershell
# Ejecuta el script automático
.\fix-electron.ps1

# O usando npm script
pnpm run fix:electron:ps1
```

**Opción 2 - Reinstalar Electron manualmente:**
```powershell
pnpm rebuild electron
pnpm exec electron-builder install-app-deps
```

**Opción 3 - Reinstalación completa:**
```powershell
# Elimina node_modules y lock file
Remove-Item -Recurse -Force node_modules
Remove-Item -Force pnpm-lock.yaml

# Reinstala todo
pnpm install
```

**Opción 4 - Instalar Electron manualmente:**
```powershell
# Encuentra el directorio de electron y ejecuta su instalador
$electronDir = (Get-ChildItem -Path "node_modules\.pnpm" -Recurse -Directory | Where-Object { $_.FullName -like "*electron@*node_modules\electron" } | Select-Object -First 1).FullName
if ($electronDir) {
    Push-Location $electronDir
    node install.js
    Pop-Location
}
```

**Verificar que Electron funciona:**
```bash
pnpm exec electron --version
```

Si después de estos pasos aún no funciona, verifica que el archivo `.npmrc` tenga `shamefully-hoist=true` (ya está configurado en este proyecto).

### La app no se abre en modo desarrollo
- Verifica que React esté corriendo en `http://localhost:3000`
- Verifica que no haya otro proceso usando el puerto 3000
- Si Electron falla, sigue las instrucciones de "Electron failed to install correctly" arriba

## 📝 Notas

- La primera vez que ejecutes `pnpm install` puede tardar varios minutos
- Necesitas conexión a internet para instalar dependencias
- pnpm es más rápido y eficiente con el espacio que npm
- Para producción, los modelos de Whisper se descargarán automáticamente la primera vez que los uses

