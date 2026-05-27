#!/usr/bin/env python3
import anthropic
import time
from datetime import datetime

# Get timestamp
timestamp = datetime.now().isoformat()
start_time = time.time()

try:
    # Initialize Anthropic client
    client = anthropic.Anthropic()

    # Make minimal API call
    message = client.messages.create(
        model="claude-opus-4-7",
        max_tokens=10,
        messages=[
            {"role": "user", "content": "ping"}
        ]
    )

    # Calculate response time
    response_time = time.time() - start_time

    # Output health check result
    print(f"[{timestamp}] Health check: OK (response time: {response_time:.3f}s)")

except Exception as e:
    print(f"[{timestamp}] Health check: FAILED ({str(e)})")
