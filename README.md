# Presupuesto empresa

Aplicación web para llevar las cuentas de una empresa: presupuesto mensual con huchas para los pagos no mensuales, tesorería y simulación por banco, extras, traspasos y tarjetas de crédito (las compras se acumulan en la tarjeta y se cargan solas en la cuenta que la paga el día de cargo, con lo comprado hasta el día de corte). Importación de extractos del banco (Excel .xls de CaixaBank, Norma 43 «Q43» de Caja Laboral y .csv; el formato se reconoce solo) en la pestaña Banco: cada movimiento se asigna a un gasto, extra, ingreso, traspaso o cargo de tarjeta (o se reparte entre varios), con propuestas por reglas guardadas y por coincidencia de importe y fecha; todo se hace en el navegador, sin servicios externos.

Los datos se cambian en Presupuesto y en Tesorería (donde también se puede poner la fecha de un movimiento concreto). Tesorería y Simulación muestran los movimientos en orden de fecha, gastos e ingresos juntos, con el saldo de la cuenta después de cada uno (en rojo si es negativo). En Simulación se pueden probar cambios que se guardan aparte, no afectan a Presupuesto ni a Tesorería y se pueden deshacer uno a uno o todos a la vez.

Se puede instalar como app en el móvil o en el ordenador (manifest.webmanifest y sw.js): la app es la misma web, así que cada cambio publicado llega a las dos.

Es una copia separada de presupuesto-casa: se publica en https://presupuesto.gaiveranalytics.com/, un dominio propio, cada una guarda lo suyo en el navegador (las claves de esta empiezan por `empresa:`), sus copias de seguridad no se pueden importar en la otra, usa la carpeta de OneDrive «Presupuesto empresa» y se instala como una app distinta.

Para probarla en el ordenador: `node servidor.mjs` y abrir http://localhost:8081/.

La primera vez, con la carpeta de OneDrive vacía, «Empezar en blanco» crea un presupuesto sin gastos ni ingresos, desde enero o desde el mes que se elija. Después, en la pestaña Banco, «Proponer conceptos» crea los gastos e ingresos a partir de los movimientos importados, con revisión previa.

Para usar OneDrive se entra con una cuenta de Microsoft 365 de la empresa; las cuentas personales no valen.

No contiene datos: los datos se guardan en el navegador o en la carpeta de OneDrive de cada usuario.
