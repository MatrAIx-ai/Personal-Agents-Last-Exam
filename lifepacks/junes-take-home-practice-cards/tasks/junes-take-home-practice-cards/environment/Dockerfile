FROM node:22.23.2-bookworm-slim@sha256:48e4b67d85f87bd551df43704e24d252f56cc5f8e9718841aace50f19948f0f9 AS node
FROM python:3.11.14-slim-bookworm@sha256:65a93d69fa75478d554f4ad27c85c1e69fa184956261b4301ebaf6dbb0a3543d
COPY --from=node /usr/local/bin/node /usr/local/bin/node
ADD https://codeload.github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tar.gz/4d815e7c733d100a6783b1d59048c7eb0e450af6 /tmp/core.tgz
RUN echo "0738172c84c5da66bb9f106bfb1bae2fe30c4394f66abed777853ad399e96509  /tmp/core.tgz" | sha256sum -c - && mkdir -m 700 /opt/pale /opt/pottery && tar -xzf /tmp/core.tgz --strip-components=1 -C /opt/pale && rm /tmp/core.tgz && useradd -m potter && install -d -o potter -g potter /work
COPY context/ /opt/pottery/task/context/
COPY environment/studio/ /opt/pottery/task/environment/studio/
COPY environment/adapter/ /opt/pottery/task/environment/adapter/
COPY environment/workspace/ /opt/pottery/task/environment/workspace/
COPY environment/pottery /usr/local/bin/pottery
ENV PYTHONDONTWRITEBYTECODE=1
WORKDIR /work
ENTRYPOINT ["python3", "/opt/pottery/task/environment/adapter/desk.py"]
