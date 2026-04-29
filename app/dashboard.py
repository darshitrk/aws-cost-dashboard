from flask import Flask, jsonify, send_from_directory
from cost_fetch import get_cost_data, get_all_metrics
import boto3

app = Flask(__name__, static_folder="../frontend")

# ── TO CHANGE INSTANCE: update INSTANCE_ID and REGION below ──────────────────
INSTANCE_ID = "i-01d2d52d43b4e36a7"
REGION      = "ap-south-1"
# ─────────────────────────────────────────────────────────────────────────────

ec2 = boto3.client('ec2', region_name=REGION)

# ---------- STATIC ROUTES ----------
@app.route('/')
def login():
    return send_from_directory('../frontend', 'login.html')

@app.route('/dashboard')
def dashboard():
    return send_from_directory('../frontend', 'dashboard.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory('../frontend', path)

# ---------- DATA ----------
@app.route('/api/data')
def data():
    metrics = get_all_metrics(INSTANCE_ID)

    cost       = None
    cost_error = None
    try:
        cost = get_cost_data()
    except Exception as e:
        cost_error = str(e)
        cost = {"total": 0.0, "dates": [], "costs": []}

    alert = "Normal"
    if metrics["cpu"] and metrics["cpu"][-1]["value"] > 60:
        alert = "High CPU Usage"

    return jsonify({"metrics": metrics, "cost": cost, "cost_error": cost_error, "alert": alert})

# ---------- INSTANCE INFO ----------
@app.route('/api/instance')
def instance_info():
    try:
        res          = ec2.describe_instances(InstanceIds=[INSTANCE_ID])
        reservations = res.get('Reservations', [])
        if not reservations:
            return jsonify({"error": "Instance not found"}), 404

        inst = reservations[0]['Instances'][0]
        name = next((t['Value'] for t in inst.get('Tags', []) if t['Key'] == 'Name'), '—')

        return jsonify({
            "id":          inst['InstanceId'],
            "name":        name,
            "type":        inst['InstanceType'],
            "state":       inst['State']['Name'],
            "region":      REGION,
            "az":          inst['Placement']['AvailabilityZone'],
            "public_ip":   inst.get('PublicIpAddress', '—'),
            "private_ip":  inst.get('PrivateIpAddress', '—'),
            "launch_time": inst['LaunchTime'].strftime('%Y-%m-%d %H:%M UTC'),
            "ami":         inst['ImageId'],
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ---------- EC2 CONTROL ----------
@app.route('/start', methods=['POST'])
def start():
    ec2.start_instances(InstanceIds=[INSTANCE_ID])
    return jsonify({"status": "started"})

@app.route('/pause', methods=['POST'])
def pause():
    """Stop the instance (keeps EBS data, resumes with /start)."""
    ec2.stop_instances(InstanceIds=[INSTANCE_ID])
    return jsonify({"status": "paused"})

@app.route('/terminate', methods=['POST'])
def terminate():
    """Permanently terminate the instance."""
    ec2.terminate_instances(InstanceIds=[INSTANCE_ID])
    return jsonify({"status": "terminated"})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080, debug=False)
