-- La tabla de sesión se migra con el esquema, no se crea al arrancar la aplicación.
CREATE TABLE "mokka_sessions" (
    "sid" varchar NOT NULL,
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL,
    CONSTRAINT "mokka_sessions_pkey" PRIMARY KEY ("sid")
);

CREATE INDEX "idx_mokka_sessions_expire" ON "mokka_sessions"("expire");
