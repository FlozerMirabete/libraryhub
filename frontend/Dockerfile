# Frontend container: static LibraryHub UI served by Nginx, with /api proxied to the backend.
FROM nginx:1.27-alpine

# Replace the stock site with the Library UI config.
RUN rm -f /etc/nginx/conf.d/default.conf
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

# The UI is plain HTML/CSS/JS, so there is no build step.
COPY public /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
