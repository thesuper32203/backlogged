FROM ghcr.io/engineer-man/piston

COPY entrypoint.sh /entrypoint.sh
RUN sed -i 's/\r//' /entrypoint.sh && chmod +x /entrypoint.sh

EXPOSE 2000

ENTRYPOINT ["/entrypoint.sh"]
