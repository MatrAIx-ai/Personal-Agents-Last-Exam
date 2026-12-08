FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
# Reuse the shared adapter's cached Debian bookworm tools layer.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git sudo python3 tmux procps && rm -rf /var/lib/apt/lists/*
# Exact TeX/Python renderer pins; retain the complete installed-package lock.
RUN apt-get update && apt-get install -y --no-install-recommends python3=3.11.2-1+b1 python3-fitz=1.21.1+ds1-1+b4 texlive-latex-base=2022.20230122-3 texlive-latex-recommended=2022.20230122-3 texlive-fonts-recommended=2022.20230122-3 texlive-binaries=2022.20220321.62855-5.1+deb12u2 && rm -rf /var/lib/apt/lists/*
RUN dpkg-query -W > /opt/tex-toolchain-packages.lock && pdflatex --version > /opt/pdflatex-version.txt && bibtex --version > /opt/bibtex-version.txt
COPY pale/ /opt/pale/
COPY pale-task/ /opt/pale-task/
ENV PALE_ROOT=/opt/pale PALE_TASK_DIR=/opt/pale-task PALE_STATE_DIR=/var/pale/state
RUN bash /opt/pale-task/install.sh
WORKDIR /workspace
