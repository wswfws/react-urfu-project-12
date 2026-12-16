# Hexlet Chat

[![Hexlet check](https://github.com/wswfws/react-urfu-project-12/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/wswfws/react-urfu-project-12/actions/workflows/hexlet-check.yml)
[![Lint](https://github.com/wswfws/react-urfu-project-12/actions/workflows/lint.yml/badge.svg)](https://github.com/wswfws/react-urfu-project-12/actions/workflows/lint.yml)

[Открыть Hexlet Chat на Render](https://react-urfu-project-12-dqte.onrender.com/)

Учебный чат на React с сервером `@hexlet/chat-server`, REST API и Socket.IO.

## Требования

- Node.js 22.12 или новее
- npm
- GNU Make для команд из `Makefile`

## Локальный запуск

```bash
make install
make develop
```

Откройте `http://localhost:5002`. Vite обслуживает клиент и проксирует REST API и Socket.IO на сервер `http://localhost:5001`.

## Проверка кода

Запустите `npm run lint` из корня проекта. Workflow Hexlet запускает официальные тесты на этапе ревью.

## Production

```bash
make build
make start
```

Сервер обслуживает собранный клиент из `dist` и API. Порт задаётся переменной окружения `PORT` (по умолчанию `5001`). Для Render Blueprint используется файл `render.yaml`.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/wswfws/react-urfu-project-12)

## Мониторинг ошибок

Создайте проект React в Sentry и добавьте его DSN в переменную среды `VITE_SENTRY_DSN` сервиса Render. Vite читает эту переменную при сборке, поэтому после изменения выполните новый деплой с пересборкой. Подходит и DSN проекта Bugsink. Для этой переменной используйте клиентский DSN, без токенов доступа к аккаунту.

SDK отправляет ошибки браузера только из production-сборок с настроенным DSN. Для проверки откройте опубликованную страницу, вызовите тестовую необработанную ошибку в отдельной браузерной сессии и найдите событие в списке Issues коллектора.

## Стек

React, Vite, Mantine, Zustand, TanStack Query, `@mantine/form`, Socket.IO и `@hexlet/chat-server`.
