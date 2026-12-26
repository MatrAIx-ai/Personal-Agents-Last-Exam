FROM mcr.microsoft.com/playwright:v1.56.1-noble@sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a
RUN apt-get update && apt-get install -y --no-install-recommends sudo && rm -rf /var/lib/apt/lists/*
COPY browser/ /opt/clinic-browser/
RUN npm ci --ignore-scripts --omit=dev --prefix /opt/clinic-browser && install -m 755 /opt/clinic-browser/pale-browser /usr/local/bin/pale-browser
ENV NODE_PATH=/opt/clinic-browser/node_modules
COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
RUN bash /opt/pale-task/install.sh
WORKDIR /workspace
