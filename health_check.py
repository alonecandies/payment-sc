#!/usr/bin/env python3
import sys
import time
import os
from datetime import datetime
import anthropic

def health_check():
    timestamp = datetime.now().isoformat()

    # Check if API key is set
    if not os.environ.get("ANTHROPIC_API_KEY"):
        status = "FAILED"
        output = f"[{timestamp}] Health check: {status} (ANTHROPIC_API_KEY not set)"
        print(output)
        return output

    try:
        start_time = time.time()

        client = anthropic.Anthropic()
        message = client.messages.create(
            model="claude-opus-4-7",
            max_tokens=10,
            messages=[
                {"role": "user", "content": "ping"}
            ]
        )

        response_time = time.time() - start_time
        status = "OK"
        output = f"[{timestamp}] Health check: {status} (response time: {response_time:.3f}s)"

    except Exception as e:
        status = "FAILED"
        output = f"[{timestamp}] Health check: {status} ({str(e)})"

    print(output)
    return output

if __name__ == "__main__":
    health_check()
