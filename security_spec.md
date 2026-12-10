# Crono Cassette — Especificación de Seguridad Firestore

## 1. Invariantes de Datos
1. **Propiedad e Identidad Verificada:** Todo usuario cliente autenticado requiere `request.auth != null && request.auth.token.email_verified == true`.
2. **Aislamiento de PII (Pilar 6):** Perfiles de usuario (`/users/{userId}`) contienen `email`, `phone`, `rut` — solo accesibles por el dueño (`request.auth.uid == userId`) o un administrador (`isAdmin()`). Nunca hay lectura masiva para clientes normales.
3. **Inmutabilidad de Privilegios (Pilar 4):** Un usuario cliente no puede autoasignarse `role: 'ADMIN'` al crear ni actualizar `/users/{userId}` ni escribir `/admins/{userId}`. Solo el propietario bootstrap (`cronocassette@gmail.com` verificado) o un administrador existente puede promover usuarios.
4. **Catálogos y Precios Indexados:** `/config/pricing`, `/c0Shells` y `/releases` son de lectura pública para cotizar y navegar la tienda, pero su escritura está restringida exclusivamente a `isAdmin()`.
5. **Integridad Temporal (Pilar 13):** Todos los campos `createdAt` y `updatedAt` se validan estrictamente contra `request.time`.
6. **Bloqueo de Estados Terminales y Consultas Seguras (Pilares 6 y 8):** Toda operación `list` en `/quotes` y `/orders` evalúa `resource.data.userId == request.auth.uid || isAdmin()`, evitando fugas entre clientes. Una orden en estado `DISPATCHED` no puede ser alterada por el cliente.

## 2. "Dirty Dozen" Payloads de Prueba Adversarial
1. Cliente intentando crear `/users/{uid}` con `role: "ADMIN"` -> Rechazado.
2. Cliente intentando actualizar `/users/{uid}` agregando campo fantasma `isAdmin: true` -> Rechazado.
3. Cliente intentando leer `/users/{otroUid}` -> Rechazado.
4. Usuario con `email_verified: false` spoofeando email de administrador -> Rechazado.
5. Cliente intentando escribir `/config/pricing` para bajar precios a $1 CLP -> Rechazado.
6. Cliente intentando crear `/quotes/{id}` con `userId` de otra víctima -> Rechazado.
7. Cliente intentando hacer `list` en `/orders` sin filtro `where('userId', '==', uid)` -> Rechazado.
8. Cliente intentando inyectar documento ID > 128 caracteres o con caracteres especiales -> Rechazado.
9. Cliente intentando modificar `depositPaid: true` en `/orders/{id}` sin pasar por transición controlada -> Rechazado.
10. Cliente intentando modificar `createdAt` a una fecha falsa pasada -> Rechazado.
11. Cliente intentando escribir en `/admins/{uid}` directamente -> Rechazado.
12. Cliente intentando eliminar una orden activa en fábrica `/orders/{id}` -> Rechazado.
