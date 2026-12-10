# BAQ Planner y sesión compartida

BAQ Planner recupera el usuario y sus permisos desde `AppContext`. Las solicitudes usan `credentials: "include"`; `apiClient` agrega `X-CSRF-Token` a las mutaciones y no envía credenciales Bearer. El identificador de usuario en memoria solo permite invalidar los estados y handoffs al cambiar de sesión.

Las transferencias `TwinHandoffPayload` y `OptimizerHandoffPayload` permanecen en memoria de aplicación. Al cerrar sesión, expirar o revocar la sesión, se eliminan esos handoffs y el proveedor vuelve a autenticar al usuario contra FastAPI.

Las rutas de planificación, previsualización y simulación se autorizan en backend mediante `plans:read` y `simulation:execute`. El servidor es la fuente de identidad y de permisos.
