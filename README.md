# GestU

App móvil multiplataforma (Ionic + Angular + Capacitor) para que estudiantes universitarios organicen sus materias, tareas y fechas de entrega.
Proyecto del módulo Énfasis en Programación Móvil – Politécnico Grancolombiano.

## Arquitectura

App **standalone**: toda la información se guarda en el dispositivo con Ionic Storage (IndexedDB) y no hay servidor.
Cada registro guarda el `userId` de su dueño, así que cada usuario solo ve sus propios datos. Las contraseñas se guardan como hash SHA-256 con sal.

```
src/app/
  core/          servicios y modelos (auth, datos, almacenamiento, notificaciones, guards)
  components/    formularios en modal y la tarjeta de tarea reutilizable
  pages/
    splash/      pantalla de carga: restaura la sesión
    auth/        login, registro, recuperar contraseña
    tabs/        barra de pestañas y rutas internas
    tasks/       listado de tareas y detalle
    subjects/    listado de materias y detalle
    calendar/    calendario semanal con entregas y eventos
    profile/     perfil, ajustes y respaldo de datos
assets/          logo, ícono y pantalla de inicio (fuente de @capacitor/assets)
android/         proyecto nativo de Android generado por Capacitor
```

## Requerimientos funcionales

| Código | Funcionalidad | Dónde |
|---|---|---|
| RF-01 | Registro e inicio de sesión | `pages/auth`, `core/auth.service.ts` |
| RF-02 | Recuperar contraseña (pregunta de seguridad) y cerrar sesión | `pages/auth/forgot-password.page.ts`, `pages/profile` |
| RF-03 | Materias: crear, editar, eliminar | `pages/subjects`, `components/subject-form.modal.ts` |
| RF-04 | Tareas: crear, editar, eliminar, completar | `pages/tasks`, `components/task-form.modal.ts` |
| RF-05 | Fecha de entrega y prioridad Alta/Media/Baja | `components/task-form.modal.ts` |
| RF-06 | Listado, búsqueda y filtros por materia, estado y prioridad | `pages/tasks/tasks.page.ts` |
| RF-07 | Calendario académico con entregas y eventos | `pages/calendar` |
| RF-08 | Recordatorios locales de tareas próximas a vencer, panel de próximas a vencer y notificación de prueba | `core/notification.service.ts`, `components/upcoming.modal.ts`, `pages/profile/settings.page.ts` |
| RF-09 | Ver y editar perfil (nombre, correo, foto) | `pages/profile`, `components/profile-form.modal.ts` |
| RF-10 | Respaldo de datos: exportar e importar materias, tareas y eventos en un archivo (reemplaza la sincronización con Firebase) | `core/backup.ts`, `core/backup.service.ts` |
| RF-11 | Capa de servicios local con la lógica de negocio | `core/*.service.ts` |

## Ejecutar en el navegador

Requiere Node.js 20 o superior.

```bash
npm install
npm start          # abre http://localhost:4200
```

## Pruebas y calidad

```bash
npm run test:unit  # pruebas unitarias (Vitest)
npm run test:e2e   # pruebas end-to-end (Playwright)
npm run lint       # ESLint + Prettier
```

## Generar el APK (Android)

Requiere **Android Studio**, que incluye el JDK y el Android SDK.
El proyecto Android ya está en la carpeta `android/`, con el ícono y la pantalla de inicio de GestU.

```bash
npm install
npm run build
npx cap sync android
npx cap open android     # abre Android Studio
```

> Si antes generaste una carpeta `android/` propia (con `npx cap add android`), bórrala antes de hacer `git pull`.

En Android Studio: **Build › Build App Bundle(s) / APK(s) › Build APK(s)**.
El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

Los recordatorios (RF-08) solo funcionan en el celular, no en el navegador.
Para probarlos: **Perfil › Ajustes de cuenta › Probar recordatorio** (llega en 10 segundos).
En Android 12 o superior, activa **Recordatorios a la hora exacta** en la misma pantalla; si no, Android puede retrasar los avisos.

### Regenerar el ícono y la pantalla de inicio

Los archivos fuente están en `assets/`. Después de cambiarlos:

```bash
npx @capacitor/assets generate --android --iconBackgroundColor '#1e3a8a' --splashBackgroundColor '#1e3a8a' --splashBackgroundColorDark '#0b1120'
```
