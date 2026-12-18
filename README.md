# 🗂️ Mini Trello — Tablero de tareas con HTML, CSS y JavaScript

**Asignatura:** Plataformas de Colaboración Digital · PCD0125 · Proyecto final

[Accede a Mini Trello aquí](https://rolando8-03.github.io/Tablero_Kanban/)

Repositorio del proyecto Mini Trello, una aplicación web tipo tablero Kanban que permite gestionar tareas por listas usando únicamente frontend y localStorage del navegador. Está pensado como práctica de interfaces web, manipulación del DOM, validaciones básicas y organización de código en equipo.

---

##  🎯Propósito del proyecto

El objetivo de este proyecto es implementar una versión simplificada de Trello que funcione directamente en el navegador, sin backend, permitiendo al usuario:

* Registrarse e iniciar sesión de forma local.
* Gestionar listas de trabajo (To Do, In Progress, Done, etc.).
* Crear, editar, mover y eliminar tarjetas de tareas.
* Guardar el estado del tablero por usuario usando localStorage.

Además, el proyecto sirve como ejercicio de:

* Diseño de interfaz y estructura HTML/CSS.
* Lógica de negocio en JavaScript puro (sin frameworks).
* Buenas prácticas básicas de seguridad, validaciones y ética en el manejo de datos.
* Documentación colaborativa (README, informe, notas técnicas).

---

## 👥 Integrantes y roles

1.  **Rolando Mayorga** — Interfaz + tablero Estructura HTML/CSS
    Responsable de la maquetación general de la aplicación: estructura de `index.html`, diseño del tablero, listas y tarjetas, estilos base en `styles.css`, tipografía, botones, distribución de áreas (auth, tablero, encabezado y footer).

2.  **Carlos Umaña** — Lógica JS Funcionalidad Trello
    Encargado de la implementación de la lógica en `app.js`: gestión de usuarios, carga y guardado del tablero, creación y modificación de listas y tarjetas, *drag & drop*, modal de creación/edición y sincronización con `localStorage`.

3.  **Moises Valle** — Seguridad y ética Validaciones + filtros
    Responsable de revisar y reforzar las validaciones de formularios y datos: control de campos vacíos, sanitización básica de entradas, uso responsable de `localStorage`, advertencias de seguridad (no usar datos reales) y lineamientos éticos sobre el uso de la aplicación.

4.  **Fabiola Lanuza** — Documentación | README + Informe:
    Encargada de la redacción y organización de la documentación del proyecto: este README, guía de uso, descripción técnica del flujo de la app y elaboración del informe final del equipo.

---

## ⚙️ Características principales del Mini Trello
🔐 Autenticación local (solo navegador)

Pestañas para Iniciar sesión y Registrarse.

Registro de usuario con usuario, correo y contraseña (sin backend).

Los usuarios se almacenan en localStorage bajo la clave mini_users.

La sesión actual se referencia con mini_current.

📌 Tablero por usuario

Cada usuario tiene su propio tablero guardado como mini_board_<usuario>.

Si el usuario es nuevo, se genera un tablero por defecto con 3 listas: To Do, In Progress, Done.

🧱 Gestión de listas

Botón “+ Añadir lista” para crear nuevas columnas.

Edición del título de cada lista usando contenteditable.

Posibilidad de eliminar listas completas (con confirmación).

📝 Gestión de tarjetas (tareas)

Creación y edición de tarjetas mediante un modal:
Título, Descripción, Etiquetas (separadas por comas), Fecha límite.

Visualización de:
Iniciales del título como avatar, descripción y etiquetas como chips de colores, fecha límite formateada con toLocaleDateString().

Etiquetas con colores automáticos:
Palabras clave como urg, imp → etiqueta roja; ui, ux → morado; back, api → azul; resto → verde.

🧲 Drag & Drop (arrastrar y soltar)

Las tarjetas son elementos draggable.

Se pueden reordenar dentro de una lista.

Se pueden mover entre listas diferentes.

Después de mover, el estado se vuelve a guardar en localStorage.

💾 Persistencia del tablero

Todo el estado (listas, tarjetas, etiquetas y fechas) se reconstruye desde el DOM con collectBoardFromDOM() y se guarda nuevamente en localStorage.

## 📐 Arquitectura y Archivos Principales

Estructura básica del proyecto:
### 📄 index.html (Estructura y Templates)

* Encabezado con marca MiniBoard y botón de “Cerrar sesión”.
* Sección de autenticación (`#auth`) con: Tabs (`#tabLogin`, `#tabRegister`) y Formularios (`#loginForm`, `#registerForm`).
* Sección del tablero (`#boardSection`) con: Título (`#boardTitle`), Botón (`#btnAddList`), Contenedor de listas (`#board`).
* **Templates:** `#listTemplate` para listas y `#cardTemplate` para tarjetas.
* Footer con nota: “Mini Trello — Frontend only (datos locales)”.

### ⚙️ app.js (Lógica de Negocio)

* **Manejo de usuarios:** `storage.getUsers()`, `storage.saveUsers()`, `storage.getCurrent()`, `storage.setCurrent()`, `storage.clearCurrent()`.
* **Manejo de tablero:** `storage.getBoard(user)` y `storage.saveBoard(user, board)`.
* **Creación:** Tablero por defecto si no existe.
* **Renderizado:** `loadBoard(user)`, `renderList(list, user)`, `createCardNode(card)`, `renderFullBoard(user)` para refrescar todo el tablero.
* **Interacción:** `wireCardEvents(card)` (drag & drop, doble click, eliminar tarjeta), `addListPrompt(user)` (crear lista).
* **Modal:** `ensureModal()` (crea el modal una vez), `openCardModal({listId, cardId})` (crear o editar tarjetas).
* **Observador:** `MutationObserver` que garantiza que cualquier `.card-item` nueva tenga eventos asociados.

---

## 🛡️ Seguridad, validaciones y ética de uso

* La aplicación es solo de demostración y corre enteramente en el navegador.
* Todos los datos (usuarios, contraseñas, tableros) se guardan en texto plano en `localStorage`. **No se debe usar con datos reales ni contraseñas que uses en otros sitios.**
* **Las validaciones implementadas incluyen:** Campos obligatorios en autenticación, evitar creación de usuarios duplicados, confirmaciones antes de borrar listas o tarjetas.
* **Recomendaciones éticas:** Usar el proyecto para fines académicos y de práctica, no compartir capturas ni datos si contienen información sensible de terceros, entender que este flujo no es adecuado para producción ni datos reales.

---

📈 Mejoras futuras potenciales
Algunas ideas que se podrían implementar más adelante:

Encriptar contraseñas, incluso usando solo frontend.

Filtros de búsqueda y etiquetas por color o tipo.

Modo oscuro/configurable por usuario.

Sincronización con backend real (API REST).

Notas o comentarios dentro de cada tarjeta.

Reordenamiento de listas completas mediante drag & drop
