pipeline {
    agent any

    environment {
        IMAGE_NAME = "aws-cost-dashboard"
        CONTAINER_NAME = "aws-cost-dashboard-app"
        PORT = "8080"
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build Docker Image') {
            steps {
                sh 'docker build -t $IMAGE_NAME .'
            }
        }

        stage('Stop Old Container') {
            steps {
                sh 'docker stop $CONTAINER_NAME || true'
                sh 'docker rm   $CONTAINER_NAME || true'
            }
        }

        stage('Run Container') {
            steps {
                withCredentials([
                    string(credentialsId: 'AWS_ACCESS_KEY_ID',     variable: 'AWS_ACCESS_KEY_ID'),
                    string(credentialsId: 'AWS_SECRET_ACCESS_KEY',  variable: 'AWS_SECRET_ACCESS_KEY')
                ]) {
                    sh '''
                        docker run -d \
                          --name $CONTAINER_NAME \
                          -p $PORT:8080 \
                          -e AWS_ACCESS_KEY_ID=$AWS_ACCESS_KEY_ID \
                          -e AWS_SECRET_ACCESS_KEY=$AWS_SECRET_ACCESS_KEY \
                          -e AWS_DEFAULT_REGION=ap-south-1 \
                          $IMAGE_NAME
                    '''
                }
            }
        }

    }

    post {
        success { echo "Dashboard is live at http://<http://localhost:8080/dashboard>:${PORT}" }
        failure { echo "Build failed — check logs above" }
    }
}
