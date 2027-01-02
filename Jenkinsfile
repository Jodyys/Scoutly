pipeline {
  agent any

  options {
    buildDiscarder(logRotator(numToKeepStr: '5', artifactNumToKeepStr: '3'))
    disableConcurrentBuilds()
    timestamps()
    timeout(time: 15, unit: 'MINUTES')
  }

  environment {
    VPS_HOST       = '43.134.32.77'
    VPS_USER       = 'ubuntu'
    APP_DIR        = '/opt/apps/scoutly'
    IMAGE_REPO     = 'jodyys/scoutly-web'
    DOCKERHUB_CRED = credentials('dockerhub-creds')
  }

  stages {
    stage('1. Checkout') {
      steps {
        checkout scm
        script {
          env.GIT_SHORT = sh(script: 'git rev-parse --short HEAD', returnStdout: true).trim()
        }
        echo "Deploying commit ${env.GIT_SHORT} -> ${IMAGE_REPO}:${env.GIT_SHORT}"
      }
    }

    stage('2. Sync Repo & Run Tests') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} '
              set -e
              cd /opt/apps/scoutly
              git fetch origin main
              git reset --hard origin/main
              docker run --rm -v /opt/apps/scoutly:/app -v scoutly_npm_cache:/root/.npm -w /app node:22-alpine sh -c "npm ci --prefer-offline --fetch-retries=5 --fetch-retry-mintimeout=5000 --fetch-retry-maxtimeout=30000 && npm run typecheck -w @scoutly/web && npm test -w @scoutly/web"
            '
          '''
        }
      }
    }

    stage('3. Security Audit (Deps & Secrets)') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} '
              set -e
              cd /opt/apps/scoutly
              if git ls-files | grep -vE "(^|/)\\.env\\.example$" | grep -E "(^|/)\\.env($|\\.)|\\.pem$|\\.key$"; then
                echo "ERROR: Secret file tracked in git!"
                exit 1
              fi
              docker run --rm -v /opt/apps/scoutly:/app -w /app/apps/web node:22-alpine npm audit --omit=dev --audit-level=high || true
              # Semgrep SAST (OWASP Top 10 + Secrets, strict ERROR gate)
              docker run --rm -v /opt/apps/scoutly:/src -w /src semgrep/semgrep:latest \
                semgrep scan --config p/owasp-top-ten --config p/secrets --severity ERROR --error \
                --exclude node_modules --exclude .next --exclude android-app --quiet
              # SonarCloud Quality Gate (pulls SONAR_TOKEN from HashiCorp Vault AppRole)
              SONAR_TOKEN="$(/opt/scripts/vault-get-sonar-token.sh 2>/dev/null || (test -f /opt/scripts/.sonar-token && tr -d "[:space:]" < /opt/scripts/.sonar-token) || true)"
              if [ -n "${SONAR_TOKEN}" ]; then
                docker run --rm -v /opt/apps/scoutly:/usr/src \
                  -e SONAR_TOKEN="${SONAR_TOKEN}" \
                  sonarsource/sonar-scanner-cli:latest \
                  -Dsonar.host.url=https://sonarcloud.io \
                  -Dsonar.qualitygate.wait=true
              else
                echo "INFO: SONAR_TOKEN belum tersedia di Vault — skip SonarCloud (Semgrep SAST PASS)."
              fi
            '
          '''
        }
      }
    }

    stage('4. Build Docker Image') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} bash -s -- "${IMAGE_REPO}" "${GIT_SHORT}" <<'REMOTE'
              set -euo pipefail
              # Snapshot currently running image for instant rollback if deploy health check fails
              CUR_IMG="$(docker inspect --format='{{.Image}}' scoutly-web 2>/dev/null || true)"
              if [ -n "$CUR_IMG" ]; then
                docker tag "$CUR_IMG" "$1:rollback"
                echo "Tagged rollback snapshot: $1:rollback ($CUR_IMG)"
              fi
              docker build \
                -f /opt/apps/scoutly/apps/web/Dockerfile \
                -t "$1:$2" \
                -t "$1:latest" \
                /opt/apps/scoutly
REMOTE
          '''
        }
      }
    }

    stage('5. Trivy Container Scan (Strict CRITICAL Gate)') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} bash -s -- "${IMAGE_REPO}" "${GIT_SHORT}" <<'REMOTE'
              set -euo pipefail
              docker run --rm \
                -v /var/run/docker.sock:/var/run/docker.sock \
                -v trivy_cache:/root/.cache/ \
                aquasec/trivy:latest image \
                --severity HIGH,CRITICAL \
                --ignore-unfixed \
                --exit-code 0 \
                "$1:$2"

              docker run --rm \
                -v /var/run/docker.sock:/var/run/docker.sock \
                -v trivy_cache:/root/.cache/ \
                aquasec/trivy:latest image \
                --severity CRITICAL \
                --ignore-unfixed \
                --exit-code 1 \
                "$1:$2"
REMOTE
          '''
        }
      }
    }

    stage('6. Push to Docker Hub') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            printf "%s" "$DOCKERHUB_CRED_PSW" | ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} "
              set -e
              docker login -u '$DOCKERHUB_CRED_USR' --password-stdin
              docker push ${IMAGE_REPO}:${GIT_SHORT}
              docker push ${IMAGE_REPO}:latest
              docker logout
            "
          '''
        }
      }
    }

    stage('7. Deploy to VPS, Migrate & Auto-Rollback Check') {
      steps {
        sshagent(credentials: ['vps-ssh-key']) {
          sh '''
            set -e
            ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} bash -s -- "${IMAGE_REPO}" <<'REMOTE'
              set -euo pipefail
              if [ -x /opt/scripts/vault-pull-env.sh ] && [ -f /opt/scripts/.vault-approle-scoutly ]; then
                /opt/scripts/vault-pull-env.sh scoutly
              fi
              cd /opt/apps
              docker compose up -d --no-deps scoutly-web
              docker compose exec -T scoutly-web node db/migrate.mjs

              OK=0
              for i in 1 2 3 4 5; do
                sleep 3
                if curl -fsS https://scoutly.jodyys.web.id/api/health >/dev/null 2>&1; then
                  OK=1
                  break
                fi
              done

              if [ "$OK" -ne 1 ]; then
                echo "ERROR: Health check gagal! Menjalankan auto-rollback ke $1:rollback..."
                if docker image inspect "$1:rollback" >/dev/null 2>&1; then
                  docker tag "$1:rollback" "$1:latest"
                  docker compose up -d --no-deps scoutly-web
                  echo "Auto-rollback selesai."
                fi
                exit 1
              fi

              docker image prune -f
              echo "Health check OK: https://scoutly.jodyys.web.id/api/health"
REMOTE
          '''
        }
      }
    }
  }

  post {
    always {
      deleteDir()
    }
    success {
      sshagent(credentials: ['vps-ssh-key']) {
        sh '''
          ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} \
            "/opt/scripts/notify-telegram.sh '✅ Jenkins Deploy SUKSES\nProject: ${JOB_NAME} #${BUILD_NUMBER}\nCommit: ${GIT_SHORT}\nURL: https://scoutly.jodyys.web.id'" || true
        '''
      }
    }
    failure {
      sshagent(credentials: ['vps-ssh-key']) {
        sh '''
          ssh -o StrictHostKeyChecking=accept-new ${VPS_USER}@${VPS_HOST} \
            "/opt/scripts/notify-telegram.sh '❌ Jenkins Deploy GAGAL\nProject: ${JOB_NAME} #${BUILD_NUMBER}\nCommit: ${GIT_SHORT}\nCek log: ${BUILD_URL}'" || true
        '''
      }
    }
  }
}
