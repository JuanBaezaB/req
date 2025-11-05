#!/usr/bin/env node
const { exec } = require('child_process');
const fs = require('fs');
const { createLogger, transports, format } = require('winston');

// Configuración del logger con winston
const logger = createLogger({
  level: 'info',
  format: format.combine(
    format.timestamp(),
    format.printf(({ timestamp, level, message }) => {
      return `${timestamp} ${level}: ${message}`;
    })
  ),
  transports: [new transports.Console()]
});

const ALLOWED = {
  low: 5,
  moderate: 5,
  high: 0,
  critical: 0
};

logger.info("Ejecutando pnpm audit...");

exec('pnpm audit --registry=https://registry.npmjs.org/ --json', (error, stdout, stderr) => {
  // Guardar el reporte en un archivo si es necesario
  fs.writeFileSync('audit-report.json', stdout);

  let report;
  try {
    report = JSON.parse(stdout);
  } catch (e) {
    logger.error("Error al parsear el reporte JSON: " + e);
    process.exit(1);
  }

  const vulnerabilities = report.metadata?.vulnerabilities;
  if (!vulnerabilities) {
    logger.error("No se encontraron datos de vulnerabilidades en el reporte.");
    process.exit(1);
  }

  const { low, moderate, high, critical } = vulnerabilities;

  logger.info("################################");
  logger.info("# Análisis de Vulnerabilidades #");
  logger.info("################################");
  logger.info(`Vulnerabilidades detectadas: Low: ${low}, Moderate: ${moderate}, High: ${high}, Critical: ${critical}`);
  logger.info(`Límites permitidos: Low: ${ALLOWED.low}, Moderate: ${ALLOWED.moderate}, High: ${ALLOWED.high}, Critical: ${ALLOWED.critical}`);

  if (low > ALLOWED.low || moderate > ALLOWED.moderate || high > ALLOWED.high || critical > ALLOWED.critical) {
    logger.error("Se detectaron vulnerabilidades fuera de los límites permitidos. Revisa el informe de auditoría.");
    process.exit(1);
  } else {
    logger.info("No se encontraron vulnerabilidades fuera de los límites permitidos.");
    process.exit(0);
  }
});