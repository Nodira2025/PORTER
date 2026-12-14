# Operación y activación

## Acceso de demostración

Abrir `https://porter-brew-house-tucuman.netlify.app/acceso?demo=1`.

- Usuario de ejemplo: `usuario@porter.com`
- Contraseña pública de prueba: `PorterDemo2026!`

Este acceso abre la demo existente en el navegador. No crea una cuenta de Supabase, no envía correos y no concede permisos reales. También se reconoce desde el formulario de acceso habitual. Los cambios de catálogo/caja/pedidos de la demo siguen siendo locales. Para un administrador real se mantiene el procedimiento de identidad confirmada descrito abajo.

En **Carta y recetas** aparecen los 72 productos transcritos de Instagram, con precio pendiente y botón **Completar ficha**. La ficha exige un precio positivo y queda oculta hasta que se active expresamente. Las fotos de las láminas son referencia histórica; al publicar un producto se puede incorporar su fotografía individual actual.

## Visita de Barrio Norte y carta interactiva

En [el recorrido de Muñecas 749](https://porter-brew-house-tucuman.netlify.app/recorrido) se puede seguir la visita guiada o caminar desde cualquier punto. Para probar directamente el interior, abrir [el salón](https://porter-brew-house-tucuman.netlify.app/recorrido?zona=Sal%C3%B3n).

- Tocá **Caminar** o usá el teclado. Desde el frente, **Entrar a Porter** te lleva por la puerta y te deja seguir caminando. Podés interrumpir ese movimiento en cualquier momento.
- En la computadora, **W** y **S** avanzan y retroceden, **A** y **D** dan pasos laterales. Las flechas verticales avanzan y retroceden, las laterales giran. Arrastrá sobre la escena para mirar alrededor.
- En el celular, mové el círculo con un dedo y arrastrá la escena con otro para mirar mientras caminás. El nombre del sector y el acceso a la carta cambian con la posición.
- Usá **Visita guiada** o **Escape** para volver al punto de referencia del sector actual. **Inicio** vuelve al frente. En la galería, las flechas pasan de una vista a la siguiente.

El modelo se descarga al abrir el recorrido. Si el dispositivo carece de WebGL 2 se muestra la galería. La opción de movimiento reducido evita los trayectos automáticos y el balanceo al caminar.

El recorrido interpreta las [fotos y la vista de calle de Google](https://share.google/hvAHLRedv7SnMjcSD) y las [publicaciones de Porter](https://www.instagram.com/porter.brew.house/). Las proporciones, la distribución, el mural y el equipamiento son aproximados. La iluminación nocturna y la ambientación del patio son propuestas visuales. Las imágenes de portada, las ilustraciones de la carta, las texturas y cuatro vistas de la galería se generaron con IA para esta presentación. La foto de la banda en la galería y en las pantallas del salón procede de [la publicación del local](https://www.instagram.com/porter.brew.house/p/DaY-Zs-kflR/). Antes de presentar las vistas como registro del local, validar el modelo con planos o fotos actualizadas y reemplazar las ilustraciones por material autorizado.

La geometría del frente utiliza recortes de `public/assets/brew/fachada.webp` de 1774 × 887 píxeles. Si se cambia esa imagen, ajustar también los recortes y el hueco de la puerta en `src/tour/model.ts`. Verificar que la cámara atraviese el paso despejado en ambos sentidos y que la perspectiva vertical conserve el cartel y el acceso. El giro de las puertas y el desplazamiento se definen en `src/tour/stops.ts`. Si falla una textura durante la carga, se conserva la navegación por la galería.

El ventanal, las persianas, el reverso del frente y de la barra son interpretaciones de las zonas que quedaban fuera de cuadro. La caminata cubre los espacios de público del modelo. Si se modifica el mobiliario, actualizar los límites en `src/tour/walking.ts` y regenerar la luz y las sombras del suelo con `node scripts/bake-floor.mjs` (Node 24 y `sharp`, que se puede instalar con `npm.cmd install --prefix .local/encoder sharp`). Incluir el archivo resultante `public/assets/brew/iluminacion.webp` en la compilación y correr `npm.cmd test`.

La carta de referencia en `/carta` conserva las láminas originales y separa los productos sin precio del catálogo comercial. La persona puede guardar favoritos en el navegador, buscar por ingrediente, deslizar entre fichas y descubrir una combinación de cocina y barra. Las combinaciones son propuestas de la interfaz. No implican descuentos. Para ensayar el carrito con precios de ejemplo, usar `/carta?demo=1`. La carta comercial lee los precios, fotos y disponibilidad del catálogo de la sucursal.

## Antes del primer servicio

- Recibir la carta vigente y los precios por sucursal. Los productos de demo son ilustrativos y nunca se importan a producción automáticamente.
- Confirmar el **correo exacto** del primer administrador. No se deduce de la cuenta de GitHub, Supabase, Netlify o del nombre de una persona.
- Registrar esa cuenta en `/acceso`, verificar su email y asignarle el rol desde una sesión autorizada en Supabase. El script `supabase/bootstrap-staff.sql` exige reemplazar explícitamente el correo, confirma una única cuenta verificada y no se ejecuta automáticamente.
- Asignar a cada empleado su rol y sucursal: `waiter` (salón), `kitchen` (cocina/barra), `cashier` (caja). Solo `admin` puede operar ambas sucursales. Las cuentas nuevas son clientes sin acceso interno.
- Supabase Auth ya tiene como Site URL `https://porter-brew-house-tucuman.netlify.app` y permite las redirecciones exactas `/club` y `/recuperar`. Si se cambia el dominio, actualizar estos valores. El correo de confirmación debe apuntar al dominio correcto. No desactivar confirmación de email para evitar este paso.
- Validar recetas y videos propios/aprobados por cocina; cargar imágenes mediante su URL HTTPS. La carga directa de archivos a Storage queda pendiente.
- Revisar las mesas reales, imprimir sus QR y hacer un servicio de prueba acompañado antes de habilitar pedidos digitales.
- Confirmar alias/CBU oficial con Porter. La app solicita la referencia y caja debe verificar la acreditación antes de registrar la transferencia.

## Caja

Efectivo esperado = fondo inicial + cobros confirmados en efectivo + ingresos adicionales − egresos. Las transferencias se registran aparte y no se suman al efectivo físico. El servidor evita cobros que superen el saldo y duplicaciones por reintento. Cada cobro identifica al empleado que lo validó. El cierre conserva esperado, declarado, diferencia, fecha y responsable.

Los tickets son **constancias internas, no facturas fiscales**. No hay pagos automáticos reales ni datos de tarjetas en esta versión.

No se puede anular un pedido entregado o con cobros. Las devoluciones, reembolsos, división detallada por comensal y facturación fiscal requieren su circuito específico antes de habilitarlos.

## Integraciones pendientes

| Integración         | Implementado                                                                     | Falta para operación completa                                                                                                |
| ------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Google Maps         | Direcciones, búsqueda de sucursal, mapa y rutas desde dirección o GPS voluntario | Validar pin/Place ID exacto y recorridos de colectivos                                                                       |
| Google reviews      | Valoración y cantidad consultadas, fecha y enlace a fuente                       | Places API/autorización para autores, fotos y reseñas actualizadas; no se inventan testimonios                               |
| Uber                | Acceso externo para consultar viaje                                              | Destino precargado mediante integración verificada y cotización; la app no estima precios ficticios                          |
| Mercado Pago        | Preferencias de pago y estado pendiente visibles                                 | Credenciales del comercio en servidor, checkout, webhooks verificados e idempotentes, conciliación/reembolsos                |
| Facturación         | Caja, exportación CSV y ticket interno                                           | Datos fiscales del comercio e integración con el proveedor correspondiente                                                   |
| Club existente      | Cuenta, puntos por consumo acreditado, premios/canjes, solicitudes de reserva    | Confirmar reglas reales, migrar socios/saldos con trazabilidad, validar uso de cupones y evitar reutilización al entregarlos |
| Pedidos anticipados | Base común y solicitudes de reserva de mesa                                      | Disponibilidad/horarios, prepago, reserva de productos y cancelaciones                                                       |

El canje de puntos emite un código; **no descuenta automáticamente un pedido**. El uso/entrega de ese beneficio debe validarse por el personal hasta implementar el circuito de cupones. No activar premios que impliquen descuento automático mientras ese circuito no esté integrado.

Los dispositivos deben tener conexión. Los pedidos reales no se encolan offline. Ante fallas se informa que los datos pueden estar desactualizados; los importes finales y transiciones se vuelven a validar en PostgreSQL.

## QR y sesiones

El QR impreso identifica la mesa; el personal abre una visita nueva. Cada dispositivo obtiene un token aleatorio privado y solo ve los pedidos creados con ese token. No se envía el token privado por enlaces. Cerrar la mesa invalida nuevas compras de esa visita. Una fotografía del QR puede compartirse: el control de apertura y la confirmación de salón limitan el abuso, pero no prueban presencia física. Para una operación de mayor exigencia agregar código de visita rotativo y límites por dispositivo/IP.

Las 12 mesas por sucursal son una configuración inicial, pendiente de comparación con el salón real. Los roles y mesas se administran en Supabase en esta primera entrega; no hay un panel de altas de empleados todavía.

# Cambiar fotos de productos

## Inicio del equipo

Al ingresar a `/equipo`, las cuentas autorizadas ven una bienvenida con fondo de Porter, reloj de Tucumán, sucursal, pedidos en curso y perfil. **Iniciar** lleva a resumen (administración), mesas (salón), cocina (preparación) o caja según el rol asignado. El resumen está en `/equipo/resumen`; las demás rutas y permisos continúan vigentes. La demo mantiene datos ficticios locales. La portada pública utiliza una paleta oscura con texturas y animaciones que respetan la preferencia de movimiento reducido.

En **Carta y recetas → Cambiar foto**, el administrador puede pegar el enlace directo HTTPS de una imagen pública, ver la vista previa y guardar. También puede quitarla o restaurar la anterior antes de guardar. La misma opción aparece al editar o completar una ficha. Esta versión admite enlaces, no subida de archivos desde el dispositivo. En la demo se guarda únicamente en ese navegador; en producción requiere una cuenta administradora autorizada.
