# MAPA DE ARQUITECTURA Y ESTADO DEL PROYECTO (AMIGOS JUGONES)

> **REGLA DE ORO PARA EL AGENTE:** Al completar cualquier tarea que agregue rutas, modifique componentes clave, reorganice la base de datos o cambie el flujo del frontend, DEBES actualizar este archivo con los cambios realizados, manteniendo un resumen conciso de 1-2 líneas por componente.

## 📁 Estructura General y Minijuegos (`amigosjugones_sin_bot/juegos/`)
- **geekstoriesbg/**: Generador HD Canvas de historias y acertijos geek con rondas de votación y revelación de misterios.
  - `index.html`: Interfaz del generador incluyendo botones de acción y control de rondas.
  - `styles.css`: Estilos visuales adaptados con soporte para `.btn-danger-ghost`.
  - `app.js`: Lógica de la aplicación, manejo de popover de emojis y función `clearAll`.
  - `canvas_cards.js`: Renderizador Canvas de tarjetas con footer corporativo unificado (tarjeta QR blanca e isotipo BLACK).
- **crucigramabg/**: Generador de crucigramas temáticos.
- **mosaicobg/**, **pistasbg/**, **puzzlebg/**, **revoltijobg/**, **siluetabg/**, **triviabg/**, **versusbg/**: Demás mini-juegos de la suite.

## 🗄️ Backend y Rutas (`amigosjugones_sin_bot/`)
- **server.py / app.py**: Servidor principal de Flask.
- **routes/**: Endpoints modularizados (búsqueda de portadas, get/post routes).
- **database/**: Gestor de base de datos SQLite y esquemas de comunidad.
